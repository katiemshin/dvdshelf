import type { CaseType, Genre } from "./movie.ts";

export type MediaType = "movie" | "tv";

/** A TMDB search hit, as returned by GET /api/search. */
export interface TmdbResult {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  year: number | null;
  poster: string | null;
  overview: string | null;
}

/** Body of POST /api/logs. tmdbId is null for a film typed in by hand. */
export interface LogCreate {
  tmdbId: number | null;
  mediaType: MediaType;
  title: string;
  year: number | null;
  watchedDate: string; // YYYY-MM-DD
  rating: number | null; // 0.5–5 in half steps
  rewatch: boolean;
  note: string | null;
}

/** One saved watch, stored in src/data/logs.json. */
export interface LogEntry {
  id: string;
  tmdbId: number | null;
  mediaType: MediaType;
  title: string;
  year: number | null;
  watchedDate: string;
  rating: number | null;
  rewatch: boolean;
  note: string | null;
  loggedAt: string; // ISO timestamp
  director: string | null;
  runtime: number | null;
  studio: string | null;
  overview: string | null;
  poster: string | null;
  genre: Genre;
  tmdbGenres: string[];
  spine: string | null;
  band: string | null;
  spineText: string;
  caseType: CaseType;
}

/** GET /api/status: whether TMDB search is available, and the local date. */
export interface ApiStatus {
  tmdb: boolean;
  today: string;
}
