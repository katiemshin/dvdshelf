import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useShelf } from "@/lib/shelf";
import { GENRES, type Genre } from "@/types/movie";
import { SORT_LABEL, sortMovies, type SortKey } from "@/lib/dvd";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Shelves } from "@/components/dvd/Shelves";
import { MediaConsole } from "@/components/dvd/MediaConsole";
import { useCaseViewer } from "@/components/dvd/CaseViewer";
import { SiteFooter, SiteNav } from "@/components/dvd/SiteChrome";
import { cn } from "@/lib/utils";

const SORTS = Object.keys(SORT_LABEL) as SortKey[];

function Stat({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div>
      <p className="font-heading text-3xl font-bold tabular-nums" data-testid={testId}>
        {value}
      </p>
      <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-white/45">{label}</p>
    </div>
  );
}

export default function Home() {
  const [sort, setSort] = useState<SortKey>("recent");
  const [genre, setGenre] = useState<Genre | "All">("All");
  const [q, setQ] = useState("");
  const { movies } = useShelf();
  const { openCase, pulledId, viewer } = useCaseViewer(movies);

  const favorites = useMemo(() => movies.filter((m) => m.favorite), [movies]);
  // the TV's channels: the 12 latest watches, whatever the shelf is sorted or filtered by
  const channels = useMemo(() => sortMovies(movies, "recent").slice(0, 12), [movies]);
  const stats = useMemo(() => {
    const rated = movies.filter((m) => m.rating !== null);
    const avg = rated.reduce((s, m) => s + (m.rating ?? 0), 0) / (rated.length || 1);
    return {
      total: movies.length,
      rated: rated.length,
      avg: avg.toFixed(2),
      rewatches: movies.filter((m) => m.watchCount > 1).length,
    };
  }, [movies]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const m of movies) c[m.genre] = (c[m.genre] ?? 0) + 1;
    return c;
  }, [movies]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = movies.filter(
      (m) =>
        (genre === "All" || m.genre === genre) &&
        (!needle ||
          m.title.toLowerCase().includes(needle) ||
          (m.director ?? "").toLowerCase().includes(needle) ||
          String(m.year) === needle),
    );
    return sortMovies(list, sort);
  }, [movies, q, genre, sort]);

  return (
    <div className="dvd-room min-h-screen text-[#F3F4F6]">
      <div className="mx-auto max-w-[1400px] px-4 pb-10 pt-8 sm:px-8">
        <SiteNav />
        <header className="mb-12 grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#E50914]">Letterboxd · katieshin</p>
            <h1 className="mt-3 font-heading text-5xl font-bold leading-[0.95] tracking-tight sm:text-6xl">
              The DVD Shelf
            </h1>
            <p className="mt-4 max-w-md text-white/60">
              Everything I've watched, boxed up in plastic keep cases. Pull one off the shelf to read the back.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 lg:justify-self-end">
            <Stat label="On the shelf" value={String(stats.total)} testId="stat-total" />
            <Stat label="Rated" value={String(stats.rated)} testId="stat-rated" />
            <Stat label="Avg rating" value={stats.avg} testId="stat-avg" />
            <Stat label="Rewatched" value={String(stats.rewatches)} testId="stat-rewatches" />
          </div>
        </header>

        <div className="sticky top-0 z-20 -mx-4 mb-10 border-b border-white/10 bg-[#0D0D11]/85 px-4 py-4 backdrop-blur-xl sm:-mx-8 sm:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40" size={16} />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search title, director, year"
                className="border-white/15 bg-white/5 pl-9 text-white placeholder:text-white/35"
                data-testid="search-input"
              />
            </div>
            <Select value={sort} onValueChange={(v: string) => setSort(v as SortKey)}>
              <SelectTrigger className="w-48 border-white/15 bg-white/5 text-white" data-testid="sort-select">
                <SelectValue>{(v) => SORT_LABEL[v as SortKey]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {SORTS.map((s) => (
                  <SelectItem key={s} value={s} data-testid={`sort-option-${s}`}>
                    {SORT_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="ml-auto font-mono text-xs text-white/45" data-testid="visible-count">
              {visible.length} {visible.length === 1 ? "case" : "cases"}
            </p>
          </div>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {(["All", ...GENRES] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenre(g)}
                data-testid={`genre-filter-${g.toLowerCase().replace(/[^a-z]+/g, "-")}`}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1 text-xs transition-colors duration-150",
                  genre === g
                    ? "border-[#E50914] bg-[#E50914] text-white"
                    : "border-white/15 text-white/70 hover:border-white/40 hover:text-white",
                )}
              >
                {g}
                <span className="ml-1.5 opacity-60">{g === "All" ? movies.length : (counts[g] ?? 0)}</span>
              </button>
            ))}
          </div>
        </div>

        <MediaConsole favorites={favorites} channels={channels} total={movies.length} onOpen={openCase} />

        {visible.length ? (
          <Shelves movies={visible} onOpen={openCase} pulledId={pulledId} />
        ) : (
          <p className="py-24 text-center text-white/50" data-testid="empty-shelf">
            No cases match that search.
          </p>
        )}

        <SiteFooter />
      </div>
      {viewer}
    </div>
  );
}
