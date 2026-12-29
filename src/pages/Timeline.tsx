import { useMemo } from "react";
import { useShelf } from "@/lib/shelf";
import type { Movie } from "@/types/movie";
import { Shelves } from "@/components/dvd/Shelves";
import { useCaseViewer } from "@/components/dvd/CaseViewer";
import { SiteFooter, SiteNav } from "@/components/dvd/SiteChrome";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

interface MonthGroup {
  key: string; // YYYY-MM
  month: number;
  watched: Movie[];
  logged: Movie[];
}

/**
 * Diary Watched Dates place a film in the month it was watched (once per diary entry).
 * Films with no diary entry are placed by the date they were logged — and labelled "logged", never "watched".
 */
function buildTimeline(movies: Movie[]) {
  const groups = new Map<string, MonthGroup>();
  const get = (iso: string) => {
    const key = iso.slice(0, 7);
    let g = groups.get(key);
    if (!g) {
      g = { key, month: Number(iso.slice(5, 7)) - 1, watched: [], logged: [] };
      groups.set(key, g);
    }
    return g;
  };
  for (const m of movies) {
    if (m.diaryDates.length) for (const d of m.diaryDates) get(d).watched.push(m);
    else get(m.loggedDate).logged.push(m);
  }
  const years = new Map<number, MonthGroup[]>();
  for (const g of [...groups.values()].sort((a, b) => b.key.localeCompare(a.key))) {
    const y = Number(g.key.slice(0, 4));
    years.set(y, [...(years.get(y) ?? []), g]);
  }
  return [...years.entries()];
}

export default function Timeline() {
  const { movies } = useShelf();
  const { openCase, pulledId, viewer } = useCaseViewer(movies);
  const years = useMemo(() => buildTimeline(movies), [movies]);
  const diaryCount = useMemo(() => movies.reduce((n, m) => n + m.diaryDates.length, 0), [movies]);

  return (
    <div className="dvd-room min-h-screen text-[#F3F4F6]">
      <div className="mx-auto max-w-[1400px] px-4 pb-10 pt-8 sm:px-8">
        <SiteNav />
        <header className="mb-12 max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#E50914]">Year by year</p>
          <h1 className="mt-3 font-heading text-5xl font-bold leading-[0.95] tracking-tight sm:text-6xl">
            Diary timeline
          </h1>
          <p className="mt-4 text-white/60">
            Every case, filed by month. Cases with a{" "}
            <span className="inline-block h-2.5 w-4 rounded-t-sm bg-[#10B981] align-middle" /> green tab come from my
            diary and sit in the month I watched them ({diaryCount} diary entries). Everything else sits in the month
            I logged it on Letterboxd — that's when it was added, not necessarily when I watched it.
          </p>
        </header>

        <div className="space-y-16">
          {years.map(([year, months]) => (
            <section key={year} data-testid={`timeline-year-${year}`}>
              <div className="sticky top-0 z-10 -mx-4 mb-6 flex items-baseline gap-4 border-b border-white/10 bg-[#0D0D11]/85 px-4 py-3 backdrop-blur-xl sm:-mx-8 sm:px-8">
                <h2 className="font-heading text-4xl font-bold tabular-nums">{year}</h2>
                <span className="font-mono text-xs uppercase tracking-[0.18em] text-white/45">
                  {months.reduce((n, g) => n + g.watched.length + g.logged.length, 0)} cases
                </span>
              </div>
              <div className="space-y-8">
                {months.map((g) => {
                  const list = [...g.watched, ...g.logged];
                  return (
                    <div
                      key={g.key}
                      className="grid gap-4 md:grid-cols-[150px_1fr]"
                      data-testid={`timeline-month-${g.key}`}
                    >
                      <div className="md:pt-8">
                        <h3 className="font-heading text-xl font-semibold">{MONTHS[g.month]}</h3>
                        <p className="mt-1 space-x-2 font-mono text-[11px] uppercase tracking-[0.14em]">
                          {g.watched.length > 0 && (
                            <span className="text-[#10B981]" data-testid={`timeline-month-${g.key}-watched`}>
                              {g.watched.length} watched
                            </span>
                          )}
                          {g.logged.length > 0 && (
                            <span className="text-white/45" data-testid={`timeline-month-${g.key}-logged`}>
                              {g.logged.length} logged
                            </span>
                          )}
                        </p>
                      </div>
                      <Shelves
                        movies={list}
                        onOpen={openCase}
                        pulledId={pulledId}
                        watchedIds={new Set(g.watched.map((m) => m.id))}
                        testId={`timeline-shelf-${g.key}`}
                        compact
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
        <SiteFooter />
      </div>
      {viewer}
    </div>
  );
}
