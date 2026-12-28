import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import { movies as letterboxd } from "@/data/movies";
import type { LogEntry } from "@/types/log";
import type { Movie } from "@/types/movie";

export const LOGS_KEY = ["logs"] as const;

const key = (mediaType: string, tmdbId: number) => `${mediaType}:${tmdbId}`;

function applyLogs(m: Movie, logs: LogEntry[]): Movie {
  const sorted = [...logs].sort((a, b) => b.watchedDate.localeCompare(a.watchedDate));
  const diaryDates = [...m.diaryDates, ...sorted.map((l) => l.watchedDate)].sort((a, b) => b.localeCompare(a));
  const prior = m.source === "log" ? 0 : m.watchCount;
  let watchCount = prior + logs.length;
  if (watchCount < 2 && logs.some((l) => l.rewatch)) watchCount = 2;
  const latestRated = sorted.find((l) => l.rating !== null);
  return {
    ...m,
    diaryDates,
    watchedDate: diaryDates[0] ?? null,
    watchCount,
    rating: latestRated?.rating ?? m.rating,
    favorite: m.favorite || logs.some((l) => l.favorite),
    logs: sorted,
  };
}

function fromLog(l: LogEntry): Movie {
  return {
    id: `log-${l.mediaType}-${l.tmdbId}`,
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

/** Letterboxd import + the user's own logs. A log for a title already on the shelf counts as another watch. */
export function mergeShelf(base: Movie[], logs: LogEntry[]): Movie[] {
  const groups = new Map<string, LogEntry[]>();
  for (const l of logs) groups.set(key(l.mediaType, l.tmdbId), [...(groups.get(key(l.mediaType, l.tmdbId)) ?? []), l]);
  const out = base.map((m) => {
    const k = m.tmdbId === null ? null : key(m.mediaType, m.tmdbId);
    const ls = k ? groups.get(k) : undefined;
    if (!ls || !k) return m;
    groups.delete(k);
    return applyLogs(m, ls);
  });
  for (const ls of groups.values()) out.push(applyLogs(fromLog(ls[0]), ls));
  return out;
}

export function findOnShelf(list: Movie[], mediaType: string, tmdbId: number) {
  return list.find((m) => m.tmdbId === tmdbId && m.mediaType === mediaType) ?? null;
}

/** The whole shelf. Logs fail soft: with no backend the Letterboxd shelf still renders. */
export function useShelf() {
  const logsQ = useQuery({ queryKey: LOGS_KEY, queryFn: () => apiGet<LogEntry[]>("/logs"), retry: 1 });
  const logs = logsQ.isError ? [] : (logsQ.data ?? []);
  const movies = useMemo(() => mergeShelf(letterboxd, logs), [logs]);
  return { movies, logs, logsAvailable: !logsQ.isError };
}
