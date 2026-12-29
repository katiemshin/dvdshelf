import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import { movies as letterboxd } from "@/data/movies";
import committedLogs from "@/data/logs.json";
import type { LogEntry } from "@/types/log";
import type { Movie } from "@/types/movie";

export const LOGS_KEY = ["logs"] as const;

/**
 * Logging needs the dev server's API (it holds the TMDB key and writes src/data/logs.json).
 * The built site shows committed logs read-only.
 */
export const canLog = import.meta.env.DEV;

const STATIC_LOGS = committedLogs as unknown as LogEntry[];

/** Comparable title: case, accents, "&"/"and" and punctuation don't matter. */
const normTitle = (t: string) =>
  t
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const tmdbKey = (mediaType: string, tmdbId: number) => `tmdb:${mediaType}:${tmdbId}`;
const titleKey = (title: string, year: number | null) => `title:${normTitle(title)}:${year ?? ""}`;
const logKey = (l: LogEntry) => (l.tmdbId !== null ? tmdbKey(l.mediaType, l.tmdbId) : titleKey(l.title, l.year));

function applyLogs(m: Movie, logs: LogEntry[]): Movie {
  const sorted = [...logs].sort((a, b) => b.watchedDate.localeCompare(a.watchedDate) || b.loggedAt.localeCompare(a.loggedAt));
  const diaryDates = [...m.diaryDates, ...sorted.map((l) => l.watchedDate)].sort((a, b) => b.localeCompare(a));
  // A Letterboxd title with no diary still counts as one watch; each log adds another.
  const watchCount = (m.source === "log" ? 0 : m.watchCount) + logs.length;
  const latestRated = sorted.find((l) => l.rating !== null);
  return {
    ...m,
    diaryDates,
    watchedDate: diaryDates[0] ?? null,
    watchCount,
    rating: latestRated?.rating ?? m.rating,
    logs: sorted,
  };
}

function fromLog(l: LogEntry): Movie {
  const slug = normTitle(l.title).replace(/ /g, "").slice(0, 40);
  return {
    id: l.tmdbId !== null ? `log-${l.mediaType}-${l.tmdbId}` : `log-${slug}-${l.year ?? "na"}`,
    source: "log",
    title: l.title,
    year: l.year ?? Number(l.watchedDate.slice(0, 4)),
    letterboxdUri: null,
    loggedDate: l.loggedAt.slice(0, 10),
    watchedDate: null,
    diaryDates: [],
    watchCount: 0,
    rating: null,
    favorite: false,
    mediaType: l.mediaType,
    tmdbId: l.tmdbId,
    director: l.director,
    runtime: l.runtime,
    studio: l.studio,
    overview: l.overview,
    poster: l.poster,
    genre: l.genre,
    tmdbGenres: l.tmdbGenres,
    spine: l.spine,
    band: l.band,
    spineText: l.spineText,
    caseType: l.caseType,
  };
}

/**
 * Letterboxd import + logs. A log for a title already on the shelf (same TMDB id, or same title
 * and year when typed in by hand) adds a watch to that case; anything else becomes a new case.
 */
export function mergeShelf(base: Movie[], logs: LogEntry[]): Movie[] {
  const groups = new Map<string, LogEntry[]>();
  for (const l of logs) groups.set(logKey(l), [...(groups.get(logKey(l)) ?? []), l]);
  const out = base.map((m) => {
    const keys = [m.tmdbId !== null ? tmdbKey(m.mediaType, m.tmdbId) : null, titleKey(m.title, m.year)];
    const mine = keys.flatMap((k) => {
      if (!k || !groups.has(k)) return [];
      const ls = groups.get(k)!;
      groups.delete(k);
      return ls;
    });
    return mine.length ? applyLogs(m, mine) : m;
  });
  for (const ls of groups.values()) out.push(applyLogs(fromLog(ls[0]), ls));
  return out;
}

/** The case a search result or typed-in title would land on, if it's already on the shelf. */
export function findOnShelf(
  list: Movie[],
  q: { mediaType: string; tmdbId: number | null; title: string; year: number | null },
): Movie | null {
  if (q.tmdbId !== null) {
    const hit = list.find((m) => m.tmdbId === q.tmdbId && m.mediaType === q.mediaType);
    if (hit) return hit;
  }
  const want = titleKey(q.title, q.year);
  return list.find((m) => titleKey(m.title, m.year) === want) ?? null;
}

/** The whole shelf: in dev, live logs from the API; on the built site, the committed logs.json. */
export function useShelf() {
  const logsQ = useQuery({
    queryKey: LOGS_KEY,
    queryFn: () => apiGet<LogEntry[]>("/logs"),
    enabled: canLog,
    initialData: STATIC_LOGS,
    retry: 1,
  });
  const logs = logsQ.isError ? STATIC_LOGS : logsQ.data;
  const movies = useMemo(() => mergeShelf(letterboxd, logs), [logs]);
  return { movies, logs };
}
