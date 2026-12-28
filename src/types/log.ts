import type { CaseType, Genre } from "@/types/movie";

export type MediaType = "movie" | "tv";

/** Mirrors backend models/logs.py TmdbResult. */
export interface TmdbResult {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  year: number | null;
  poster: string | null;
  overview: string | null;
}

/** Mirrors backend models/logs.py LogCreate. */
export interface LogCreate {
  tmdbId: number;
  mediaType: MediaType;
  watchedDate: string; // YYYY-MM-DD
  rating: number | null;
  rewatch: boolean;
  favorite: boolean;
  note: string | null;
}

/** Mirrors backend models/logs.py LogEntry. */
export interface LogEntry {
  id: string;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  year: number | null;
  watchedDate: string;
  rating: number | null;
  rewatch: boolean;
  favorite: boolean;
  note: string | null;
  loggedAt: string;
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

/** Mirrors backend models/logs.py Today. */
export interface Today {
  today: string;
}
