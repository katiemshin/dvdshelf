import type { CaseType, Movie } from "@/types/movie";

/** 1 mm on screen. Front ≈ 130 × 184 mm, standard spine 14 mm. */
export const MM = 1.3;
export const CASE_HEIGHT = Math.round(184 * MM);
export const COVER_WIDTH = Math.round(130 * MM);

export const SPINE_MM: Record<CaseType, number> = { slim: 9, standard: 14, double: 22, boxset: 30 };
export const spineWidth = (c: CaseType) => Math.round(SPINE_MM[c] * MM);

export const CASE_LABEL: Record<CaseType, string> = {
  slim: "Slim case",
  standard: "Standard case",
  double: "Double-disc",
  boxset: "Box set",
};

export const posterUrl = (path: string, size: "w185" | "w342" | "w500" = "w342") =>
  `https://image.tmdb.org/t/p/${size}${path}`;

function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Small deterministic PRNG seeded from title + year. */
function rng(seed: string) {
  let a = fnv1a(seed);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type CaseColor = "black" | "clear" | "white";
export const SPINE_FONTS = [
  "'Space Grotesk Variable', sans-serif",
  "'Instrument Sans Variable', sans-serif",
  "'JetBrains Mono Variable', monospace",
  "'Outfit Variable', sans-serif",
];

export interface CaseStyle {
  color: CaseColor;
  lean: number; // degrees, subtle
  depth: number; // px pushed back into the shelf
  wear: number; // 0..0.14 scuff opacity
  font: string;
  caps: boolean;
  weight: number;
}

export function caseStyle(m: Pick<Movie, "title" | "year">): CaseStyle {
  const r = rng(`${m.title}|${m.year}`);
  const c = r();
  const color: CaseColor = c < 0.8 ? "black" : c < 0.92 ? "clear" : "white";
  const leanRoll = r();
  const lean = leanRoll < 0.12 ? (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.9) : 0;
  return {
    color,
    lean,
    depth: Math.floor(r() * 4),
    wear: r() * 0.14,
    font: SPINE_FONTS[Math.floor(r() * SPINE_FONTS.length)],
    caps: r() < 0.45,
    weight: [500, 600, 700][Math.floor(r() * 3)],
  };
}

export const CASE_PLASTIC: Record<CaseColor, string> = {
  black: "#111115",
  clear: "rgba(190,200,215,0.35)",
  white: "#e4e4e7",
};

export type SortKey = "recent" | "rating" | "year" | "title";
export const SORT_LABEL: Record<SortKey, string> = {
  recent: "Recently watched",
  rating: "Highest rated",
  year: "Release year",
  title: "Title A–Z",
};

const titleKey = (t: string) => t.replace(/^(the|a|an)\s+/i, "").toLowerCase();

/** Recent = watchedDate, else loggedDate, newest first; ties by release year (newest) then title. */
export function sortMovies(list: Movie[], key: SortKey): Movie[] {
  const out = [...list].sort(
    (a, b) =>
      (b.watchedDate ?? b.loggedDate).localeCompare(a.watchedDate ?? a.loggedDate) ||
      b.year - a.year ||
      a.title.localeCompare(b.title),
  );
  if (key === "rating") out.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
  if (key === "year") out.sort((a, b) => b.year - a.year);
  if (key === "title") out.sort((a, b) => titleKey(a.title).localeCompare(titleKey(b.title)));
  return out;
}

export function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatRuntime(min: number) {
  const h = Math.floor(min / 60);
  return h ? `${h}h ${min % 60}m` : `${min}m`;
}
