import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { ApiError, apiDelete, apiGet, apiPost } from "@/lib/api";
import { LOGS_KEY, canLog, findOnShelf, useShelf } from "@/lib/shelf";
import { formatDate, posterUrl } from "@/lib/dvd";
import type { ApiStatus, LogCreate, LogEntry, TmdbResult } from "@/types/log";
import { Input } from "@/components/ui/input";
import { Stars } from "@/components/dvd/Stars";
import { StarRatingInput } from "@/components/dvd/StarRatingInput";
import { useCaseViewer } from "@/components/dvd/CaseViewer";
import { SiteFooter, SiteNav } from "@/components/dvd/SiteChrome";
import { cn } from "@/lib/utils";

/** What's being logged: a TMDB pick, or a title typed in by hand (no TMDB id). */
type LogTarget = Omit<TmdbResult, "tmdbId"> & { tmdbId: number | null; source: "tmdb" | "manual" };

const errorText = (err: unknown) =>
  err instanceof ApiError && err.body && typeof err.body === "object" && "detail" in err.body
    ? String((err.body as { detail: unknown }).detail)
    : "Couldn't reach the log API. Is yarn dev running?";

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function Label({ htmlFor, children }: { htmlFor?: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block font-mono text-[11px] uppercase tracking-[0.18em] text-white/55">
      {children}
    </label>
  );
}

function Thumb({ poster, title }: { poster: string | null; title: string }) {
  return poster ? (
    <img src={posterUrl(poster, "w185")} alt="" loading="lazy" className="h-[66px] w-[44px] shrink-0 rounded-[3px] object-cover" />
  ) : (
    <div className="flex h-[66px] w-[44px] shrink-0 items-center justify-center rounded-[3px] bg-white/10 p-1 text-center text-[8px] leading-tight text-white/50">
      {title}
    </div>
  );
}

export default function Log() {
  const qc = useQueryClient();
  const { movies, logs } = useShelf();
  const { openCase, viewer } = useCaseViewer(movies);
  const ids = { q: useId(), title: useId(), year: useId(), date: useId(), rating: useId(), note: useId() };

  const status = useQuery({ queryKey: ["status"], queryFn: () => apiGet<ApiStatus>("/status"), enabled: canLog });
  const today = status.data?.today ?? new Date().toLocaleDateString("en-CA");
  const tmdbOn = status.data?.tmdb ?? false;

  const [manual, setManual] = useState(false);
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim(), 300);
  const [pick, setPick] = useState<LogTarget | null>(null);
  const [title, setTitle] = useState("");
  const [year, setYear] = useState("");
  const [watchedDate, setWatchedDate] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [rewatch, setRewatch] = useState(false);
  const [note, setNote] = useState("");

  const useManual = manual || (status.isSuccess && !tmdbOn);
  const results = useQuery({
    queryKey: ["search", dq],
    queryFn: () => apiGet<TmdbResult[]>(`/search?q=${encodeURIComponent(dq)}`),
    enabled: canLog && tmdbOn && !useManual && !pick && dq.length >= 2,
    staleTime: 5 * 60_000,
  });

  // what will be logged, from either mode
  const target: LogTarget | null = useManual
    ? title.trim()
      ? { source: "manual", tmdbId: null, mediaType: "movie", title: title.trim(), year: year ? Number(year) : null, poster: null, overview: null }
      : null
    : pick;
  const onShelf = target ? findOnShelf(movies, target) : null;
  const onShelfId = onShelf?.id ?? null;

  // a film already on the shelf is a rewatch by default; the box stays editable
  useEffect(() => setRewatch(onShelfId !== null), [onShelfId]);

  const reset = () => {
    setPick(null);
    setQ("");
    setTitle("");
    setYear("");
    setRating(null);
    setRewatch(false);
    setNote("");
    setWatchedDate("");
  };

  const save = useMutation({
    mutationFn: (body: LogCreate) => apiPost<LogEntry>("/logs", body),
    onSuccess: (entry) => {
      qc.invalidateQueries({ queryKey: LOGS_KEY });
      toast.success(`Logged ${entry.title}`, {
        description: entry.rating !== null ? `${entry.rating} stars · ${formatDate(entry.watchedDate)}` : formatDate(entry.watchedDate),
      });
      reset();
    },
    onError: (err) => toast.error(errorText(err)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiDelete<void>(`/logs/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: LOGS_KEY });
      toast.success("Log removed");
    },
    onError: (err) => toast.error(errorText(err)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!target) return;
    save.mutate({
      tmdbId: target.tmdbId,
      mediaType: target.mediaType,
      title: target.title,
      year: target.year,
      watchedDate: watchedDate || today,
      rating,
      rewatch,
      note: note.trim() || null,
    });
  };

  const recent = useMemo(() => [...logs].sort((a, b) => b.loggedAt.localeCompare(a.loggedAt)).slice(0, 12), [logs]);
  const caseFor = (l: LogEntry) => findOnShelf(movies, l);

  return (
    <div className="dvd-room min-h-screen text-[#F3F4F6]">
      <div className="mx-auto max-w-[1400px] px-4 pb-10 pt-8 sm:px-8">
        <SiteNav />
        <header className="mb-10 max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#E50914]">New entry</p>
          <h1 className="mt-3 font-heading text-5xl font-bold leading-[0.95] tracking-tight sm:text-6xl">Log a film</h1>
          <p className="mt-4 text-white/60">
            Find it, rate it, put it on the shelf. A film that's already there gets another watch and a new diary date.
          </p>
        </header>

        {!canLog ? (
          <p className="max-w-2xl rounded-lg border border-white/10 bg-white/[0.03] p-5 text-white/70" data-testid="log-unavailable">
            Logging runs on my computer: <code className="font-mono text-white">yarn dev</code> saves new entries to{" "}
            <code className="font-mono text-white">src/data/logs.json</code>, and they show up here once that file is pushed.
          </p>
        ) : (
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <form onSubmit={submit} className="space-y-7 rounded-xl border border-white/10 bg-white/[0.03] p-5 sm:p-7" data-testid="log-form">
              {/* 1. what */}
              <section>
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <Label htmlFor={useManual ? ids.title : ids.q}>Film or series</Label>
                  {tmdbOn && (
                    <button
                      type="button"
                      onClick={() => {
                        setManual((m) => !m);
                        setPick(null);
                      }}
                      className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/45 underline-offset-4 hover:text-white hover:underline"
                      data-testid="log-mode-toggle"
                    >
                      {useManual ? "Search TMDB instead" : "Can't find it? Type it in"}
                    </button>
                  )}
                </div>

                {status.isSuccess && !tmdbOn && (
                  <p className="mb-3 rounded-md border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-2 text-xs text-[#FCD34D]" data-testid="log-no-tmdb">
                    TMDB search is off. Add <code className="font-mono">TMDB_API_KEY</code> to <code className="font-mono">.env</code> and restart{" "}
                    <code className="font-mono">yarn dev</code> to get posters and details. Typed-in titles get a plain sleeve.
                  </p>
                )}

                {useManual ? (
                  <div className="grid grid-cols-[1fr_7rem] gap-3">
                    <Input
                      id={ids.title}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Title"
                      maxLength={200}
                      className="h-11 border-white/15 bg-white/5 text-base text-white placeholder:text-white/35"
                      data-testid="log-title-input"
                    />
                    <Input
                      id={ids.year}
                      value={year}
                      onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      placeholder="Year"
                      inputMode="numeric"
                      aria-label="Release year"
                      className="h-11 border-white/15 bg-white/5 text-base text-white placeholder:text-white/35"
                      data-testid="log-year-input"
                    />
                  </div>
                ) : pick ? (
                  <div className="flex items-center gap-4 rounded-lg border border-white/15 bg-white/5 p-3" data-testid="log-picked">
                    <Thumb poster={pick.poster} title={pick.title} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-heading text-lg font-bold">{pick.title}</p>
                      <p className="font-mono text-xs text-white/50">
                        {pick.year ?? "Year unknown"} · {pick.mediaType === "tv" ? "TV series" : "Film"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPick(null)}
                      className="rounded-full p-2 text-white/50 transition-colors duration-150 hover:bg-white/10 hover:text-white"
                      aria-label="Choose a different title"
                      data-testid="log-unpick"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40" size={18} />
                      <Input
                        id={ids.q}
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Search TMDB, e.g. Past Lives"
                        autoComplete="off"
                        className="h-11 border-white/15 bg-white/5 pl-10 text-base text-white placeholder:text-white/35"
                        data-testid="log-search-input"
                      />
                    </div>
                    {dq.length >= 2 && (
                      <ul className="mt-2 max-h-[22rem] overflow-y-auto rounded-lg border border-white/10 bg-[#121217]" data-testid="log-search-results">
                        {results.isFetching && !results.data && <li className="px-4 py-3 text-sm text-white/50">Searching…</li>}
                        {results.isError && <li className="px-4 py-3 text-sm text-[#FCA5A5]">{errorText(results.error)}</li>}
                        {results.data?.length === 0 && <li className="px-4 py-3 text-sm text-white/50">Nothing on TMDB by that name.</li>}
                        {results.data?.map((r) => {
                          const there = findOnShelf(movies, r);
                          return (
                            <li key={`${r.mediaType}-${r.tmdbId}`}>
                              <button
                                type="button"
                                onClick={() => setPick({ ...r, source: "tmdb" })}
                                className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors duration-100 hover:bg-white/[0.06] focus-visible:bg-white/[0.08] focus-visible:outline-none"
                                data-testid={`log-result-${r.mediaType}-${r.tmdbId}`}
                              >
                                <Thumb poster={r.poster} title={r.title} />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate font-semibold">{r.title}</span>
                                  <span className="font-mono text-xs text-white/45">
                                    {r.year ?? "—"} · {r.mediaType === "tv" ? "TV" : "Film"}
                                  </span>
                                </span>
                                {there && (
                                  <span className="shrink-0 rounded-sm bg-[#10B981]/15 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#34D399]">
                                    On shelf
                                  </span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}

                {onShelf && (
                  <p className="mt-3 text-sm text-[#34D399]" data-testid="log-on-shelf">
                    Already on your shelf · watched {onShelf.watchCount}× · this adds another watch.
                  </p>
                )}
              </section>

              {/* 2. rating */}
              <section>
                <Label htmlFor={ids.rating}>Your rating</Label>
                <StarRatingInput id={ids.rating} value={rating} onChange={setRating} />
              </section>

              {/* 3. when + rewatch */}
              <section className="flex flex-wrap items-end gap-6">
                <div>
                  <Label htmlFor={ids.date}>Watched on</Label>
                  <input
                    id={ids.date}
                    type="date"
                    value={watchedDate || today}
                    max={today}
                    min="1900-01-01"
                    onChange={(e) => setWatchedDate(e.target.value)}
                    className="h-11 rounded-lg border border-white/15 bg-white/5 px-3 text-base text-white [color-scheme:dark] focus-visible:border-white/40 focus-visible:outline-none"
                    data-testid="log-date-input"
                  />
                </div>
                <label className="flex h-11 cursor-pointer items-center gap-2.5 text-sm text-white/80">
                  <input
                    type="checkbox"
                    checked={rewatch}
                    onChange={(e) => setRewatch(e.target.checked)}
                    className="h-4 w-4 accent-[#10B981]"
                    data-testid="log-rewatch-checkbox"
                  />
                  I've seen it before
                </label>
              </section>

              {/* 4. note */}
              <section>
                <Label htmlFor={ids.note}>Note (optional)</Label>
                <textarea
                  id={ids.note}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="A line to remember it by"
                  className="w-full resize-y rounded-lg border border-white/15 bg-white/5 px-3 py-2.5 text-base text-white placeholder:text-white/35 focus-visible:border-white/40 focus-visible:outline-none"
                  data-testid="log-note-input"
                />
                <p className="mt-1 text-right font-mono text-[10px] text-white/35">{note.length}/500</p>
              </section>

              <button
                type="submit"
                disabled={!target || save.isPending}
                className="h-12 w-full rounded-lg bg-[#E50914] font-heading text-base font-bold text-white transition-colors duration-150 hover:bg-[#F6121D] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/40"
                data-testid="log-submit"
              >
                {save.isPending ? "Putting it on the shelf…" : target ? `Log ${target.title}` : "Pick a film to log"}
              </button>
            </form>

            {/* recent logs */}
            <section aria-labelledby="recent-logs" data-testid="recent-logs">
              <h2 id="recent-logs" className="mb-4 font-mono text-xs uppercase tracking-[0.3em] text-white/55">
                Recently logged
              </h2>
              {recent.length === 0 ? (
                <p className="rounded-lg border border-dashed border-white/15 p-6 text-sm text-white/50">
                  Nothing logged here yet. Your Letterboxd history is already on the shelf.
                </p>
              ) : (
                <ul className="divide-y divide-white/10 rounded-lg border border-white/10">
                  {recent.map((l) => {
                    const m = caseFor(l);
                    return (
                      <li key={l.id} className="flex items-center gap-3 p-3">
                        <button
                          type="button"
                          onClick={(e) => m && openCase(m, e.currentTarget.getBoundingClientRect())}
                          className={cn("flex min-w-0 flex-1 items-center gap-3 text-left", m && "cursor-pointer")}
                          aria-label={`Open ${l.title}`}
                          data-testid={`recent-log-${l.id}`}
                        >
                          <Thumb poster={m?.poster ?? l.poster} title={l.title} />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold">{l.title}</span>
                            <span className="font-mono text-xs text-white/45">
                              {formatDate(l.watchedDate)}
                              {l.rewatch && <span className="text-[#34D399]"> · rewatch</span>}
                            </span>
                            {l.rating !== null && (
                              <span className="mt-1 block">
                                <Stars rating={l.rating} size={13} />
                              </span>
                            )}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => remove.mutate(l.id)}
                          disabled={remove.isPending}
                          className="rounded-full p-2 text-white/40 transition-colors duration-150 hover:bg-[#E50914]/15 hover:text-[#F87171]"
                          aria-label={`Remove the ${formatDate(l.watchedDate)} log of ${l.title}`}
                          data-testid={`remove-log-${l.id}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-4 text-xs text-white/40">
                Logs are saved to <code className="font-mono">src/data/logs.json</code>. Commit and push it to put them on the live site.
              </p>
            </section>
          </div>
        )}

        <SiteFooter />
      </div>
      {viewer}
    </div>
  );
}
