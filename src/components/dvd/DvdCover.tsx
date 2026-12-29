import type { Movie } from "@/types/movie";
import { CASE_PLASTIC, caseStyle, posterUrl } from "@/lib/dvd";
import { DiscIcon } from "./DiscIcon";

interface Props {
  movie: Movie;
  width: number;
  size?: "w185" | "w342" | "w500";
  testId?: string;
  /** Hide the small built-in favourite badge (when the caller adds its own sticker). */
  hideFavoriteBadge?: boolean;
}

/** Front of the keep case: poster cropped (object-cover) inside a glossy plastic sleeve. */
export function DvdCover({ movie, width, size = "w342", testId, hideFavoriteBadge = false }: Props) {
  const s = caseStyle(movie);
  const height = Math.round((width * 184) / 130);
  return (
    <div
      className="relative shrink-0 rounded-[5px] p-[5px] shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85)]"
      style={{ width, height, background: CASE_PLASTIC[s.color] }}
      data-testid={testId ?? `dvd-cover-${movie.id}`}
    >
      <div className="relative h-full w-full overflow-hidden rounded-[2px] bg-[#1d1d24]">
        {movie.poster ? (
          <img
            src={posterUrl(movie.poster, size)}
            alt={`${movie.title} poster`}
            loading="lazy"
            decoding="async"
            className="h-full w-full scale-[1.03] object-cover"
            data-testid="dvd-cover-poster"
          />
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[repeating-linear-gradient(0deg,rgba(255,255,255,0.03)_0_1px,transparent_1px_14px)] p-4 text-center"
            data-testid="dvd-cover-plain-sleeve"
          >
            <DiscIcon size={28} color="rgba(255,255,255,0.45)" />
            <p className="font-heading text-sm font-semibold leading-tight text-white/90">{movie.title}</p>
            <p className="font-mono text-xs text-white/50">{movie.year}</p>
          </div>
        )}
      </div>
      <span className="dvd-gloss-front pointer-events-none absolute inset-0 rounded-[5px]" />
      {/* hinge groove on the left */}
      <span className="pointer-events-none absolute inset-y-[3px] left-[3px] w-[2px] rounded bg-black/30" />
      {movie.favorite && !hideFavoriteBadge && (
        <span
          className="absolute right-2 top-2 rotate-6 rounded-full bg-[#EF4444] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-white shadow-md ring-1 ring-white/60"
          data-testid="favorite-sticker"
        >
          ★ Fav
        </span>
      )}
    </div>
  );
}
