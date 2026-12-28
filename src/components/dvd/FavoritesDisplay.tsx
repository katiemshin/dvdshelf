import type { Movie } from "@/types/movie";
import { DvdCover } from "./DvdCover";

export function FavoritesDisplay({ movies, onOpen }: { movies: Movie[]; onOpen: (m: Movie) => void }) {
  if (!movies.length) return null;
  return (
    <section className="relative mb-14" data-testid="favorites-display">
      <div className="mb-5 flex items-baseline gap-4">
        <h2 className="font-heading text-2xl font-bold tracking-tight">Favorites</h2>
        <span className="font-mono text-xs uppercase tracking-[0.2em] text-white/40">Face-out · staff picks</span>
      </div>
      <div className="relative rounded-2xl border border-white/10 bg-[#161620]/90 px-6 pt-8 shadow-2xl backdrop-blur-md">
        <div className="flex flex-wrap items-end gap-6 sm:gap-10">
          {movies.map((m, i) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onOpen(m)}
              className="group relative outline-none transition-transform duration-300 ease-out hover:-translate-y-2 focus-visible:-translate-y-2"
              style={{ transform: `rotate(${[-1.2, 0.6, -0.4, 1][i % 4]}deg)` }}
              data-testid={`favorite-card-${m.id}`}
              aria-label={`Favorite: ${m.title} (${m.year})`}
            >
              <DvdCover movie={m} width={150} size="w342" />
            </button>
          ))}
        </div>
        {/* display ledge */}
        <div className="-mx-6 mt-0 h-3 rounded-b-2xl bg-[linear-gradient(180deg,#3a2b20,#221a15)] shadow-[0_10px_20px_rgba(0,0,0,0.7)]" />
      </div>
    </section>
  );
}
