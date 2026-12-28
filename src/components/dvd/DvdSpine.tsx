import { memo } from "react";
import type { Movie } from "@/types/movie";
import { CASE_HEIGHT, CASE_PLASTIC, caseStyle, spineWidth } from "@/lib/dvd";
import { DiscIcon } from "./DiscIcon";

const ICON_ZONE = 26;
const BAND = 7;
const STUDIO_ZONE = 58;

/** Pure visual of a keep-case spine (plastic shell + sleeve + gloss + wear). Fills its parent. */
export function SpineFace({ movie }: { movie: Movie }) {
  const s = caseStyle(movie);
  const w = spineWidth(movie.caseType);
  const sleeve = movie.spine ?? "#2b2b31";
  const ink = movie.poster ? movie.spineText : "#e5e5ea";
  const titleRoom = CASE_HEIGHT - ICON_ZONE - BAND - (movie.studio ? STUDIO_ZONE : 12) - 10;
  const label = s.caps ? movie.title.toUpperCase() : movie.title;
  // shrink long titles to fit, down to a floor, then ellipsis truncates the rest
  const base = Math.min(w * 0.58, movie.caseType === "boxset" ? 15 : 12);
  const perChar = s.caps ? 0.68 : 0.58;
  const fontSize = Math.max(7, Math.min(base, titleRoom / (label.length * perChar)));

  return (
    <>
      <span
        className="absolute inset-0 rounded-[2.5px]"
        style={{
          background: CASE_PLASTIC[s.color],
          boxShadow:
            "inset 0 2px 0 rgba(255,255,255,0.16), inset 0 -2px 0 rgba(0,0,0,0.55), 1px 0 0 rgba(0,0,0,0.6), -1px 0 0 rgba(255,255,255,0.05)",
        }}
      />
      <span
        className="absolute inset-x-[1.5px] top-[3px] bottom-[3px] flex flex-col items-center overflow-hidden rounded-[1px]"
        style={{ background: sleeve, color: ink }}
      >
        <span className="flex shrink-0 items-center justify-center" style={{ height: ICON_ZONE }}>
          <DiscIcon size={Math.min(12, w - 6)} color={ink} />
        </span>
        {movie.band && <span className="w-full shrink-0" style={{ height: BAND, background: movie.band }} />}
        <span
          className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap py-1.5 leading-none"
          data-testid="dvd-spine-title"
          style={{
            writingMode: "vertical-rl",
            fontFamily: s.font,
            fontWeight: s.weight,
            fontSize,
            letterSpacing: s.caps ? "0.06em" : "0.01em",
            maxHeight: titleRoom + 12,
            textShadow: ink === "#ffffff" ? "0 1px 1px rgba(0,0,0,0.45)" : "none",
          }}
        >
          {label}
        </span>
        {movie.studio && (
          <span
            className="shrink-0 overflow-hidden text-ellipsis whitespace-nowrap pb-1.5 font-mono uppercase leading-none opacity-75"
            style={{ writingMode: "vertical-rl", fontSize: Math.min(7, w * 0.4), maxHeight: STUDIO_ZONE }}
            data-testid="dvd-spine-studio"
          >
            {movie.studio}
          </span>
        )}
      </span>
      <span className="dvd-gloss pointer-events-none absolute inset-0 rounded-[2.5px]" />
      <span
        className="pointer-events-none absolute inset-0 rounded-[2.5px]"
        style={{
          opacity: s.wear,
          background:
            "radial-gradient(circle at 20% 4%, #fff 0 1px, transparent 2px), radial-gradient(circle at 80% 97%, #fff 0 1px, transparent 2px), linear-gradient(180deg, rgba(255,255,255,0.5), transparent 6%, transparent 94%, rgba(255,255,255,0.5))",
        }}
      />
      {movie.favorite && (
        <span
          className="absolute left-1/2 top-[34px] h-2.5 w-2.5 -translate-x-1/2 rounded-full border border-white/70 bg-[#EF4444] shadow"
          data-testid="dvd-spine-favorite-sticker"
          aria-hidden="true"
        />
      )}
    </>
  );
}

interface Props {
  movie: Movie;
  onOpen: (m: Movie, rect: DOMRect) => void;
  /** Case is currently pulled off the shelf — leave an empty slot. */
  pulled?: boolean;
  /** Timeline: this entry comes from a diary Watched Date. */
  watched?: boolean;
}

function DvdSpineBase({ movie, onOpen, pulled, watched }: Props) {
  const s = caseStyle(movie);
  return (
    <button
      type="button"
      onClick={(e) => onOpen(movie, e.currentTarget.getBoundingClientRect())}
      data-testid={`dvd-spine-${movie.id}`}
      data-pulled={pulled ? "true" : undefined}
      aria-label={`${movie.title} (${movie.year})${movie.rating ? `, ${movie.rating} stars` : ""}`}
      title={`${movie.title} (${movie.year})`}
      className="dvd-spine group relative shrink-0 cursor-pointer rounded-[2.5px] outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]"
      style={{
        width: spineWidth(movie.caseType),
        height: CASE_HEIGHT,
        transform: `translateY(${-s.depth}px) rotate(${s.lean}deg)`,
        transformOrigin: s.lean < 0 ? "bottom left" : "bottom right",
        zIndex: s.lean ? 1 : 2,
        filter: s.depth ? `brightness(${1 - s.depth * 0.04})` : undefined,
        opacity: pulled ? 0 : 1,
      }}
    >
      <SpineFace movie={movie} />
      {watched && (
        <span
          className="absolute -top-2 left-1/2 h-3 w-[70%] -translate-x-1/2 rounded-t-sm bg-[#10B981] shadow"
          data-testid="dvd-spine-watched-tab"
          aria-hidden="true"
        />
      )}
    </button>
  );
}

export const DvdSpine = memo(DvdSpineBase);
