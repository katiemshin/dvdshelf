/**
 * The dev server's log API. It runs inside `yarn dev` only, so the TMDB key stays in Node and
 * never reaches the browser. Logs are saved to src/data/logs.json; commit that file to publish them.
 *
 *   GET    /api/status          { tmdb, today }
 *   GET    /api/search?q=       TMDB movie + TV search
 *   GET    /api/logs            every log
 *   POST   /api/logs            save one (LogCreate) → LogEntry
 *   DELETE /api/logs/:id        remove one
 */
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import type { Plugin } from "vite";
import type { LogCreate, LogEntry, MediaType, TmdbResult } from "../src/types/log.ts";
import {
  Tmdb,
  assignGenre,
  caseTypeFor,
  details,
  posterBytes,
  sampleColors,
  spineTextFor,
  type TmdbDetails,
} from "./build-movies.ts";

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Local calendar date, so "today" matches the clock on this computer rather than UTC. */
function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > 64 * 1024) {
        reject(new HttpError(413, "Request body too large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : null);
      } catch {
        reject(new HttpError(400, "Body is not valid JSON"));
      }
    });
    req.on("error", reject);
  });
}

/** Checks a LogCreate from the browser; anything off is a 422 with a readable reason. */
export function validateLog(body: unknown, today: string): LogCreate {
  const b = (body ?? {}) as Record<string, unknown>;
  const bad = (msg: string) => new HttpError(422, msg);

  const mediaType = b.mediaType === "tv" ? "tv" : b.mediaType === "movie" ? "movie" : null;
  if (!mediaType) throw bad("mediaType must be movie or tv");
  const tmdbId = b.tmdbId === null || b.tmdbId === undefined ? null : Number(b.tmdbId);
  if (tmdbId !== null && (!Number.isInteger(tmdbId) || tmdbId <= 0)) throw bad("tmdbId must be a positive integer");

  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (!title || title.length > 200) throw bad("Title is required (200 characters max)");
  const year = b.year === null || b.year === undefined || b.year === "" ? null : Number(b.year);
  if (year !== null && (!Number.isInteger(year) || year < 1870 || year > Number(today.slice(0, 4)) + 1))
    throw bad("Year doesn't look right");

  const watchedDate = typeof b.watchedDate === "string" ? b.watchedDate : "";
  const [y, m, d] = watchedDate.split("-").map(Number);
  const cal = new Date(y, m - 1, d);
  // round-trip through a Date so impossible days like 2026-02-31 are rejected, not rolled over
  if (!/^\d{4}-\d{2}-\d{2}$/.test(watchedDate) || cal.getFullYear() !== y || cal.getMonth() !== m - 1 || cal.getDate() !== d)
    throw bad("Watched date must be a real date (YYYY-MM-DD)");
  if (watchedDate > today) throw bad("Watched date can't be in the future");
  if (watchedDate < "1900-01-01") throw bad("Watched date is too far back");

  const rating = b.rating === null || b.rating === undefined ? null : Number(b.rating);
  if (rating !== null && !(rating >= 0.5 && rating <= 5 && Number.isInteger(rating * 2)))
    throw bad("Rating must be 0.5 to 5 in half stars");

  const note = typeof b.note === "string" && b.note.trim() ? b.note.trim() : null;
  if (note && note.length > 500) throw bad("Note is limited to 500 characters");

  return { tmdbId, mediaType, title, year, watchedDate, rating, rewatch: b.rewatch === true, note };
}

interface SearchHit {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  overview?: string;
}

export function logApi(opts: { root: string; tmdbKey?: string }): Plugin {
  const file = join(opts.root, "src/data/logs.json");
  const tmdb = opts.tmdbKey ? new Tmdb(opts.tmdbKey, false) : null;

  const readLogs = (): LogEntry[] => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as LogEntry[]) : []);
  const writeLogs = (logs: LogEntry[]) => {
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(logs, null, 2)}\n`);
    renameSync(tmp, file); // atomic: a crash never leaves half a file
  };

  async function search(q: string): Promise<TmdbResult[]> {
    if (!tmdb) throw new HttpError(503, "Add TMDB_API_KEY to .env and restart yarn dev to search TMDB.");
    const res = await tmdb.get<{ results: SearchHit[] }>("/search/multi", { query: q, include_adult: "false" }, false);
    return res.results
      .filter((h) => h.media_type === "movie" || h.media_type === "tv")
      .slice(0, 10)
      .map((h) => {
        const date = h.release_date || h.first_air_date || "";
        return {
          tmdbId: h.id,
          mediaType: h.media_type as MediaType,
          title: h.title ?? h.name ?? "",
          year: date ? Number(date.slice(0, 4)) : null,
          poster: h.poster_path ?? null,
          overview: h.overview?.trim() || null,
        };
      });
  }

  async function createLog(input: LogCreate): Promise<LogEntry> {
    let d: TmdbDetails | null = null;
    if (input.tmdbId !== null) {
      if (!tmdb) throw new HttpError(503, "TMDB_API_KEY is not set, so TMDB titles can't be looked up.");
      d = await details(tmdb, input.mediaType, input.tmdbId);
    }
    let colors: { spine: string; band: string } | null = null;
    if (d?.poster) {
      try {
        colors = await sampleColors(await posterBytes(d.poster, false));
      } catch {
        colors = null; // a poster that won't load just means default case colours
      }
    }
    const mediaType = d?.mediaType ?? input.mediaType;
    const runtime = d?.runtime ?? null;
    const entry: LogEntry = {
      id: randomUUID(),
      tmdbId: input.tmdbId,
      mediaType,
      title: input.title,
      year: input.year,
      watchedDate: input.watchedDate,
      rating: input.rating,
      rewatch: input.rewatch,
      note: input.note,
      loggedAt: new Date().toISOString(),
      director: d?.director ?? null,
      runtime,
      studio: d?.studio ?? null,
      overview: d?.overview ?? null,
      poster: d?.poster ?? null,
      genre: assignGenre(d),
      tmdbGenres: d?.tmdbGenres ?? [],
      spine: colors?.spine ?? null,
      band: colors?.band ?? null,
      spineText: spineTextFor(colors?.spine ?? null),
      caseType: caseTypeFor(mediaType, runtime),
    };
    writeLogs([...readLogs(), entry]);
    return entry;
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", "http://localhost");
    const send = (status: number, body?: unknown) => {
      res.statusCode = status;
      if (body === undefined) return res.end();
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify(body));
    };
    try {
      if (req.method === "GET" && url.pathname === "/status") return send(200, { tmdb: !!tmdb, today: localToday() });
      if (req.method === "GET" && url.pathname === "/search") {
        const q = (url.searchParams.get("q") ?? "").trim();
        return send(200, q.length < 2 ? [] : await search(q.slice(0, 100)));
      }
      if (url.pathname === "/logs" && req.method === "GET") return send(200, readLogs());
      if (url.pathname === "/logs" && req.method === "POST") {
        return send(201, await createLog(validateLog(await readBody(req), localToday())));
      }
      const del = url.pathname.match(/^\/logs\/([\w-]+)$/);
      if (del && req.method === "DELETE") {
        const logs = readLogs();
        const next = logs.filter((l) => l.id !== del[1]);
        if (next.length === logs.length) throw new HttpError(404, "No log with that id");
        writeLogs(next);
        return send(204);
      }
      throw new HttpError(404, "Not found");
    } catch (err) {
      if (err instanceof HttpError) return send(err.status, { detail: err.message });
      const message = err instanceof Error ? err.message : String(err);
      server?.config.logger.error(`[log-api] ${message}`);
      return send(502, { detail: message.includes("TMDB") ? message : "Something went wrong saving that log." });
    }
  }

  let server: import("vite").ViteDevServer | undefined;
  return {
    name: "dvd-shelf-log-api",
    apply: "serve",
    configureServer(s) {
      server = s;
      s.middlewares.use("/api", (req, res) => void handle(req, res));
    },
  };
}
