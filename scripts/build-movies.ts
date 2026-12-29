/**
 * Builds src/data/movies.ts from a Letterboxd export plus TMDB metadata.
 *
 *   yarn data [path/to/letterboxd-export]      (default: ./letterboxd)
 *
 * Needs TMDB_API_KEY (a v3 API key or a v4 read-access token) in the environment or in .env.
 * The key is only read here, at build time; nothing in src/ ever sees it.
 *
 * Every TMDB response and poster is cached under scripts/.cache, so re-runs are fast and
 * offline-friendly. Pass --refresh to ignore the cache.
 *
 * Matching: scripts/tmdb-pins.json pins titles to a TMDB id (and optionally a genre). Anything
 * not pinned is searched by title + year (±1); only a confident match is used. Everything
 * else stays on the shelf with fallbacks and is listed in the report instead of guessed.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(ROOT, "scripts/.cache");
const PINS_FILE = join(ROOT, "scripts/tmdb-pins.json");
const OUT_FILE = join(ROOT, "src/data/movies.ts");
const API = "https://api.themoviedb.org/3";
const IMG = "https://image.tmdb.org/t/p";

// ---------------------------------------------------------------- types

export type Genre =
  | "Superhero"
  | "Action & Adventure"
  | "Comedy"
  | "Drama"
  | "Horror"
  | "Sci-Fi & Fantasy"
  | "Thriller & Crime"
  | "Romance"
  | "Musical"
  | "Animation"
  | "Documentary";
export type CaseType = "slim" | "standard" | "double" | "boxset";
export type MediaType = "movie" | "tv";

/** One title from watched.csv joined with ratings.csv and diary.csv. */
export interface LetterboxdEntry {
  title: string;
  year: number;
  letterboxdUri: string;
  loggedDate: string;
  watchedDate: string | null;
  diaryDates: string[];
  watchCount: number;
  rating: number | null;
  favorite: boolean;
}

/** What we keep from TMDB for one title. */
export interface TmdbDetails {
  mediaType: MediaType;
  tmdbId: number;
  director: string | null;
  runtime: number | null;
  studio: string | null;
  overview: string | null;
  poster: string | null;
  tmdbGenres: string[];
  companies: string[];
  keywords: string[];
}

interface Pin {
  /** "movie:123" or "tv:456" */
  tmdb: string;
  genre?: Genre;
  note?: string;
}

// ---------------------------------------------------------------- Letterboxd

/** RFC 4180 CSV: quoted fields may hold commas, newlines and "" escapes. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((r) => r.some((f) => f !== ""));
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

/** Join key. Never the name alone (two Planet of the Apes) and never the URI (diary URIs differ). */
const joinKey = (name: string, year: string | number) => `${name}\u0000${year}`;

export function readLetterboxd(dir: string): LetterboxdEntry[] {
  const read = (f: string) => parseCsv(readFileSync(join(dir, f), "utf8"));
  const watched = read("watched.csv");
  const ratings = read("ratings.csv");
  const diary = read("diary.csv");
  const profile = read("profile.csv");

  const rating = new Map(ratings.map((r) => [joinKey(r.Name, r.Year), Number(r.Rating)]));
  const diaryDates = new Map<string, string[]>();
  for (const d of diary) {
    const k = joinKey(d.Name, d.Year);
    diaryDates.set(k, [...(diaryDates.get(k) ?? []), d["Watched Date"]]);
  }
  // Only Favorite Films is used from profile.csv.
  const favorites = new Set(
    (profile[0]?.["Favorite Films"] ?? "")
      .split(",")
      .map((u) => u.trim())
      .filter(Boolean),
  );

  return watched.map((w) => {
    const k = joinKey(w.Name, w.Year);
    const dates = [...(diaryDates.get(k) ?? [])].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
    const r = rating.get(k);
    return {
      title: w.Name,
      year: Number(w.Year),
      letterboxdUri: w["Letterboxd URI"],
      loggedDate: w.Date, // the day it was added to Letterboxd, not the day it was watched
      watchedDate: dates[0] ?? null, // only from the diary
      diaryDates: dates,
      watchCount: dates.length || 1,
      rating: r === undefined || Number.isNaN(r) ? null : r,
      favorite: favorites.has(w["Letterboxd URI"]),
    };
  });
}

// ---------------------------------------------------------------- TMDB client

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class Tmdb {
  key: string;
  refresh: boolean;
  requests = 0;
  cacheHits = 0;
  private nextSlot = 0;
  private static readonly GAP_MS = 60; // ≈16 req/s, well under TMDB's ~40-50 req/s ceiling

  constructor(key: string, refresh: boolean) {
    this.key = key;
    this.refresh = refresh;
  }

  /**
   * GET a TMDB path, cached on disk by path + params (the key is never part of the cache name).
   * Pass useCache=false for interactive searches, which should be fresh and not pile up on disk.
   */
  async get<T>(path: string, params: Record<string, string | number | undefined> = {}, useCache = true): Promise<T> {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined) qs.set(k, String(v));
    const id = `${path}?${qs}`;
    const file = join(CACHE, "tmdb", `${createHash("sha1").update(id).digest("hex")}.json`);
    if (useCache && !this.refresh && existsSync(file)) {
      this.cacheHits++;
      return JSON.parse(readFileSync(file, "utf8")).body as T;
    }

    const bearer = this.key.startsWith("eyJ"); // v4 read-access tokens are JWTs
    if (!bearer) qs.set("api_key", this.key);
    for (let attempt = 0; ; attempt++) {
      const wait = this.nextSlot - Date.now();
      this.nextSlot = Math.max(Date.now(), this.nextSlot) + Tmdb.GAP_MS;
      if (wait > 0) await sleep(wait);
      this.requests++;
      const res = await fetch(`${API}${path}?${qs}`, {
        headers: { accept: "application/json", ...(bearer ? { authorization: `Bearer ${this.key}` } : {}) },
      });
      if (res.ok) {
        const body = (await res.json()) as T;
        if (useCache) {
          mkdirSync(dirname(file), { recursive: true });
          writeFileSync(file, JSON.stringify({ id, body }));
        }
        return body;
      }
      if ((res.status === 429 || res.status >= 500) && attempt < 5) {
        const retryAfter = Number(res.headers.get("retry-after"));
        await sleep(retryAfter > 0 ? retryAfter * 1000 : 500 * 2 ** attempt);
        continue;
      }
      if (res.status === 401) throw new Error("TMDB rejected TMDB_API_KEY (401). Check the key.");
      throw new Error(`TMDB ${res.status} for ${path}`);
    }
  }
}

// ---------------------------------------------------------------- matching

/** Comparable title: accents, case, "&"/"and" and punctuation don't matter. */
export const normTitle = (t: string) =>
  t
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

interface Candidate {
  id: number;
  title: string;
  originalTitle: string;
  year: number | null;
  votes: number;
}

interface SearchHit {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  vote_count?: number;
}

export type MatchResult =
  | { kind: "match"; mediaType: MediaType; tmdbId: number }
  | { kind: "uncertain"; reason: string; suggestions: string[] }
  | { kind: "none" };

const toCandidate = (h: SearchHit): Candidate => {
  const date = h.release_date || h.first_air_date || "";
  return {
    id: h.id,
    title: h.title ?? h.name ?? "",
    originalTitle: h.original_title ?? h.original_name ?? "",
    year: date ? Number(date.slice(0, 4)) : null,
    votes: h.vote_count ?? 0,
  };
};

const describe = (mt: MediaType, c: Candidate) => `${mt}:${c.id} "${c.title}" (${c.year ?? "?"})`;

/**
 * Pure decision over search candidates. Confident = same normalized title and a year within ±1.
 * Several confident candidates: an exact-year one wins if it clearly out-ranks the rest by votes;
 * otherwise the title is uncertain. Near misses (same year, different title) become suggestions.
 */
export function decide(title: string, year: number, mediaType: MediaType, cands: Candidate[]): MatchResult {
  const want = normTitle(title);
  const near = cands.filter((c) => c.year !== null && Math.abs(c.year - year) <= 1);
  const confident = near.filter((c) => normTitle(c.title) === want || normTitle(c.originalTitle) === want);
  if (confident.length === 0) {
    const suggestions = near.slice(0, 3).map((c) => describe(mediaType, c));
    return suggestions.length ? { kind: "uncertain", reason: "no exact title match", suggestions } : { kind: "none" };
  }
  const ranked = [...confident].sort(
    (a, b) => Number(b.year === year) - Number(a.year === year) || b.votes - a.votes,
  );
  const [best, second] = ranked;
  const clearWinner =
    !second || (best.year === year && second.year !== year) || second.votes < Math.max(5, best.votes * 0.25);
  if (clearWinner) return { kind: "match", mediaType, tmdbId: best.id };
  return {
    kind: "uncertain",
    reason: "several titles match",
    suggestions: ranked.slice(0, 3).map((c) => describe(mediaType, c)),
  };
}

async function search(tmdb: Tmdb, mediaType: MediaType, title: string, year: number): Promise<MatchResult> {
  const path = mediaType === "movie" ? "/search/movie" : "/search/tv";
  const yearParam = mediaType === "movie" ? "year" : "first_air_date_year";
  const seen = new Map<number, Candidate>();
  // with the year first (short titles like "Up" or "Us" drown otherwise), then without it for ±1
  for (const params of [{ [yearParam]: year }, {}]) {
    const res = await tmdb.get<{ results: SearchHit[] }>(path, { query: title, include_adult: "false", ...params });
    for (const h of res.results) if (!seen.has(h.id)) seen.set(h.id, toCandidate(h));
    const r = decide(title, year, mediaType, [...seen.values()]);
    if (r.kind === "match") return r;
  }
  return decide(title, year, mediaType, [...seen.values()]);
}

/** These are series on TMDB, so they go straight to TV search. Everything else tries movies first. */
const KNOWN_TV = new Set(
  [
    "WandaVision",
    "Obi-Wan Kenobi",
    "The Queen's Gambit",
    "Maid",
    "Adolescence",
    "Normal People",
    "Stranger Things 5: The Finale",
  ].map(normTitle),
);

async function match(tmdb: Tmdb, e: LetterboxdEntry): Promise<MatchResult> {
  const order: MediaType[] = KNOWN_TV.has(normTitle(e.title)) ? ["tv", "movie"] : ["movie", "tv"];
  const first = await search(tmdb, order[0], e.title, e.year);
  if (first.kind === "match") return first;
  const second = await search(tmdb, order[1], e.title, e.year);
  if (second.kind === "match") return second;
  const suggestions = [first, second].flatMap((r) => (r.kind === "uncertain" ? r.suggestions : []));
  return suggestions.length ? { kind: "uncertain", reason: "no confident match", suggestions } : { kind: "none" };
}

// ---------------------------------------------------------------- details

interface Named {
  name: string;
}

export async function details(tmdb: Tmdb, mediaType: MediaType, id: number): Promise<TmdbDetails> {
  if (mediaType === "movie") {
    const m = await tmdb.get<{
      runtime: number | null;
      overview: string;
      poster_path: string | null;
      genres: Named[];
      production_companies: Named[];
      credits: { crew: { job: string; name: string }[] };
      keywords: { keywords: Named[] };
    }>(`/movie/${id}`, { append_to_response: "credits,keywords" });
    const directors = [...new Set(m.credits.crew.filter((c) => c.job === "Director").map((c) => c.name))];
    return {
      mediaType,
      tmdbId: id,
      director: directors.join(", ") || null,
      runtime: m.runtime || null,
      studio: m.production_companies[0]?.name ?? null,
      overview: m.overview?.trim() || null,
      poster: m.poster_path || null,
      tmdbGenres: m.genres.map((g) => g.name),
      companies: m.production_companies.map((c) => c.name),
      keywords: m.keywords.keywords.map((k) => k.name),
    };
  }
  const t = await tmdb.get<{
    overview: string;
    poster_path: string | null;
    genres: Named[];
    created_by: Named[];
    networks: Named[];
    production_companies: Named[];
    keywords: { results: Named[] };
  }>(`/tv/${id}`, { append_to_response: "keywords" });
  return {
    mediaType,
    tmdbId: id,
    director: t.created_by.map((c) => c.name).join(", ") || null, // creator stands in for director
    runtime: null, // a box set has no single runtime
    studio: t.networks[0]?.name ?? null, // network stands in for studio
    overview: t.overview?.trim() || null,
    poster: t.poster_path || null,
    tmdbGenres: t.genres.map((g) => g.name),
    companies: t.production_companies.map((c) => c.name),
    keywords: t.keywords.results.map((k) => k.name),
  };
}

// ---------------------------------------------------------------- genre & case

const TMDB_TO_GENRE: Record<string, Genre | null> = {
  Action: "Action & Adventure",
  Adventure: "Action & Adventure",
  "Action & Adventure": "Action & Adventure",
  War: "Action & Adventure",
  Western: "Action & Adventure",
  Comedy: "Comedy",
  Drama: "Drama",
  History: "Drama",
  "War & Politics": "Drama",
  Soap: "Drama",
  Horror: "Horror",
  "Science Fiction": "Sci-Fi & Fantasy",
  Fantasy: "Sci-Fi & Fantasy",
  "Sci-Fi & Fantasy": "Sci-Fi & Fantasy",
  Thriller: "Thriller & Crime",
  Crime: "Thriller & Crime",
  Mystery: "Thriller & Crime",
  Romance: "Romance",
  Music: null, // a film about music isn't a musical; the "musical" keyword decides that
  Family: null,
  "TV Movie": null,
  Kids: null,
};

const MARVEL_DC_COMPANY = /^(marvel( studios| entertainment| enterprises| television)?|dc( studios| films| entertainment| comics)?)$/i;
const MARVEL_DC_KEYWORD = /^(based on (marvel|dc) comics?|marvel cinematic universe.*|dc extended universe.*|dc universe.*)$/i;

/** Animation, Documentary, Superhero (Marvel/DC), then the most defining genre. Default Drama. */
export function assignGenre(d: Pick<TmdbDetails, "tmdbGenres" | "companies" | "keywords"> | null): Genre {
  if (!d) return "Drama";
  if (d.tmdbGenres.includes("Animation")) return "Animation";
  if (d.tmdbGenres.includes("Documentary")) return "Documentary";
  if (d.companies.some((c) => MARVEL_DC_COMPANY.test(c)) || d.keywords.some((k) => MARVEL_DC_KEYWORD.test(k)))
    return "Superhero";
  if (d.keywords.some((k) => /^musical$/i.test(k))) return "Musical";
  for (const g of d.tmdbGenres) {
    const mapped = TMDB_TO_GENRE[g];
    if (mapped) return mapped;
  }
  return "Drama";
}

/** Slim under 90 min, standard 90-150, double-disc over 150, box set for TV; standard when unknown. */
export function caseTypeFor(mediaType: MediaType, runtime: number | null): CaseType {
  if (mediaType === "tv") return "boxset";
  if (runtime === null) return "standard";
  return runtime < 90 ? "slim" : runtime > 150 ? "double" : "standard";
}

// ---------------------------------------------------------------- poster colours

type RGB = [number, number, number];
const hex = ([r, g, b]: RGB) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

function luminance([r, g, b]: RGB): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const INK_DARK = "#111115";
const INK_LIGHT = "#ffffff";

/** White or near-black, whichever reads better on the spine colour. */
export function spineTextFor(spine: string | null): string {
  if (!spine) return INK_LIGHT;
  const n = parseInt(spine.slice(1), 16);
  const L = luminance([(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  return contrast(L, luminance([17, 17, 21])) >= contrast(L, 1) ? INK_DARK : INK_LIGHT;
}

export async function posterBytes(path: string, refresh: boolean): Promise<Buffer> {
  const file = join(CACHE, "posters", path.replace(/^\//, ""));
  if (!refresh && existsSync(file)) return readFileSync(file);
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${IMG}/w185${path}`);
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, buf);
      return buf;
    }
    if (attempt >= 3) throw new Error(`poster ${res.status} for ${path}`);
    await sleep(500 * 2 ** attempt);
  }
}

/**
 * spine = average of the poster's left edge (what the spine would continue);
 * band = the most saturated mid-tone colour on the poster, averaged over its strongest pixels.
 */
export async function sampleColors(img: Buffer): Promise<{ spine: string; band: string }> {
  const W = 40;
  const H = 60;
  const { data } = await sharp(img).removeAlpha().resize(W, H, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  const px = (x: number, y: number): RGB => {
    const i = (y * W + x) * 3;
    return [data[i], data[i + 1], data[i + 2]];
  };
  const edge: RGB = [0, 0, 0];
  const EDGE_COLS = 3;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < EDGE_COLS; x++) {
      const p = px(x, y);
      for (let c = 0; c < 3; c++) edge[c] += p[c] / (H * EDGE_COLS);
    }

  // Band: the poster's dominant vivid hue. Weight every pixel's hue by how vivid it is, find the
  // heaviest 20° bucket, then lift it to at least a readable accent strength.
  const BUCKETS = 18;
  const weight = new Array<number>(BUCKETS).fill(0);
  const members: [number, number, number][][] = Array.from({ length: BUCKETS }, () => []);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [h, s, l] = rgbToHsl(px(x, y));
      if (s < 0.15 || l < 0.12 || l > 0.9) continue; // greys, near-black and near-white carry no hue
      const b = Math.floor(h / (360 / BUCKETS)) % BUCKETS;
      weight[b] += s * (1 - Math.abs(l - 0.5));
      members[b].push([h, s, l]);
    }
  const best = weight.indexOf(Math.max(...weight));
  let band: RGB;
  if (weight[best] === 0) band = [178, 62, 62]; // colourless poster: a neutral red accent
  else {
    const ms = members[best];
    // circular mean of hue inside the bucket, plain means for s and l
    const sx = ms.reduce((a, [h]) => a + Math.cos((h * Math.PI) / 180), 0);
    const sy = ms.reduce((a, [h]) => a + Math.sin((h * Math.PI) / 180), 0);
    const h = ((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360;
    const s = ms.reduce((a, [, s]) => a + s, 0) / ms.length;
    const l = ms.reduce((a, [, , l]) => a + l, 0) / ms.length;
    band = hslToRgb(h, Math.max(s, 0.48), Math.min(0.62, Math.max(0.38, l)));
  }
  return { spine: hex(edge), band: hex(band) };
}

// ---------------------------------------------------------------- output

/** "Lilo & Stitch" (2002) -> "liloandstitch-2002": alphanumerics only, 40 chars max, then the year. */
export const movieId = (title: string, year: number) =>
  `${title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 40)}-${year}`;

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** watchedDate, else loggedDate, newest first; then release year (newest first); then title. */
export const shelfOrder = <T extends { watchedDate: string | null; loggedDate: string; year: number; title: string }>(
  a: T,
  b: T,
) => cmp(b.watchedDate ?? b.loggedDate, a.watchedDate ?? a.loggedDate) || b.year - a.year || cmp(a.title, b.title);

export function renderMoviesTs(movies: object[]): string {
  const body = JSON.stringify(movies, null, 1).replace(/("rating": )(\d)(,?)$/gm, "$1$2.0$3"); // 4 -> 4.0, so ratings always read as half-star steps
  return [
    "// GENERATED by scripts/build-movies.ts from the Letterboxd export + TMDB.",
    "// Do not edit by hand — re-run `yarn data` instead.",
    'import type { Movie } from "@/types/movie";',
    "",
    `export const movies: Movie[] = ${body};`,
    "",
  ].join("\n");
}

// ---------------------------------------------------------------- main

async function pool<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const refresh = args.includes("--refresh");
  const exportDir = resolve(args.find((a) => !a.startsWith("--")) ?? join(ROOT, "letterboxd"));
  const key = process.env.TMDB_API_KEY?.trim();
  if (!key) {
    console.error("TMDB_API_KEY is not set. Put it in .env (TMDB_API_KEY=...) or export it, then re-run.");
    process.exit(1);
  }
  if (!existsSync(join(exportDir, "watched.csv"))) {
    console.error(`No watched.csv in ${exportDir}. Pass the Letterboxd export folder as the first argument.`);
    process.exit(1);
  }

  const tmdb = new Tmdb(key, refresh);
  const pins: Record<string, Pin> = existsSync(PINS_FILE) ? JSON.parse(readFileSync(PINS_FILE, "utf8")) : {};
  const entries = readLetterboxd(exportDir);
  console.log(`Letterboxd: ${entries.length} titles from ${exportDir}`);

  const unmatched: string[] = [];
  const uncertain: { title: string; reason: string; suggestions: string[] }[] = [];
  const missingPoster: string[] = [];
  const failures: string[] = [];

  const movies = await pool(entries, 4, async (e, i) => {
    const label = `${e.title} (${e.year})`;
    const pin = pins[label];
    let d: TmdbDetails | null = null;
    try {
      let target: { mediaType: MediaType; tmdbId: number } | null = null;
      if (pin) {
        const [mt, id] = pin.tmdb.split(":");
        target = { mediaType: mt as MediaType, tmdbId: Number(id) };
      } else {
        const r = await match(tmdb, e);
        if (r.kind === "match") target = r;
        else if (r.kind === "uncertain") uncertain.push({ title: label, reason: r.reason, suggestions: r.suggestions });
        else unmatched.push(label);
      }
      if (target) d = await details(tmdb, target.mediaType, target.tmdbId);
    } catch (err) {
      if (err instanceof Error && err.message.includes("401")) throw err;
      failures.push(`${label}: ${err instanceof Error ? err.message : err}`);
    }

    let colors: { spine: string; band: string } | null = null;
    if (d?.poster) {
      try {
        colors = await sampleColors(await posterBytes(d.poster, refresh));
      } catch (err) {
        failures.push(`${label} poster colours: ${err instanceof Error ? err.message : err}`);
      }
    } else missingPoster.push(label);

    if ((i + 1) % 25 === 0) console.log(`  ${i + 1}/${entries.length}`);
    const mediaType = d?.mediaType ?? "movie";
    const runtime = d?.runtime ?? null;
    return {
      id: movieId(e.title, e.year),
      title: e.title,
      year: e.year,
      letterboxdUri: e.letterboxdUri,
      loggedDate: e.loggedDate,
      watchedDate: e.watchedDate,
      watchCount: e.watchCount,
      diaryDates: e.diaryDates,
      rating: e.rating,
      favorite: e.favorite,
      mediaType,
      tmdbId: d?.tmdbId ?? null,
      director: d?.director ?? null,
      runtime,
      studio: d?.studio ?? null,
      overview: d?.overview ?? null,
      poster: d?.poster ?? null,
      genre: pin?.genre ?? assignGenre(d),
      tmdbGenres: d?.tmdbGenres ?? [],
      spine: colors?.spine ?? null,
      band: colors?.band ?? null,
      spineText: spineTextFor(colors?.spine ?? null),
      caseType: caseTypeFor(mediaType, runtime),
    };
  });

  const ids = new Set(movies.map((m) => m.id));
  if (ids.size !== movies.length) throw new Error("Duplicate movie ids; two titles slug to the same id.");
  movies.sort(shelfOrder);
  writeFileSync(OUT_FILE, renderMoviesTs(movies));

  const list = (xs: string[]) => (xs.length ? xs.map((x) => `\n    - ${x}`).join("") : " none");
  console.log(`\nWrote ${movies.length} titles to src/data/movies.ts`);
  console.log(`TMDB: ${tmdb.requests} requests, ${tmdb.cacheHits} from cache`);
  console.log(`  Unmatched (kept with fallbacks):${list(unmatched)}`);
  console.log(
    `  Uncertain (not guessed; pin one in scripts/tmdb-pins.json):${list(
      uncertain.map((u) => `${u.title} — ${u.reason}${u.suggestions.length ? `: ${u.suggestions.join("; ")}` : ""}`),
    )}`,
  );
  console.log(`  Missing posters (plain sleeve):${list(missingPoster)}`);
  if (failures.length) console.log(`  Errors:${list(failures)}`);
}

// Run only when executed directly (`yarn data`), not when the dev server's log API imports it.
const isMain = !!process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
