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

import type { LogEntry } from "@/types/log";

export interface Movie {
  id: string;
  /** Where the case came from; absent on the Letterboxd import. */
  source?: "letterboxd" | "log";
  title: string;
  year: number;
  letterboxdUri: string | null;
  /** Date the title was added (Letterboxd watched.csv, or first logged here) — NOT the day it was watched. */
  loggedDate: string;
  /** Latest diary Watched Date; null when there is no diary entry. */
  watchedDate: string | null;
  watchCount: number;
  /** Every diary Watched Date, newest first (empty when no diary entry). */
  diaryDates: string[];
  /** 0.5–5 in half steps; null when unrated. */
  rating: number | null;
  favorite: boolean;
  mediaType: "movie" | "tv";
  tmdbId: number | null;
  /** Director(s); for TV, the creator(s). */
  director: string | null;
  /** Minutes. */
  runtime: number | null;
  /** Production company; for TV, the network. */
  studio: string | null;
  overview: string | null;
  /** TMDB poster path, e.g. "/abc.jpg". */
  poster: string | null;
  genre: Genre;
  tmdbGenres: string[];
  /** Colour sampled from the poster's left edge. */
  spine: string | null;
  /** Saturated accent sampled from the poster. */
  band: string | null;
  /** Readable text colour on `spine`. */
  spineText: string;
  caseType: CaseType;
  /** Entries logged in this app, newest watch first. */
  logs?: LogEntry[];
}

export const GENRES: Genre[] = [
  "Superhero",
  "Action & Adventure",
  "Comedy",
  "Drama",
  "Horror",
  "Sci-Fi & Fantasy",
  "Thriller & Crime",
  "Romance",
  "Musical",
  "Animation",
  "Documentary",
];
