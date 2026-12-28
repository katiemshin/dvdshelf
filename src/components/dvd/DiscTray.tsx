import { useState } from "react";
import type { Movie } from "@/types/movie";
import { CASE_PLASTIC, caseStyle, posterUrl } from "@/lib/dvd";

/**
 * The right-hand inside of an open keep case: plastic tray, hub clips and the printed disc.
 * Clicking the disc spins it; `spinOnOpen` gives it one spin as soon as it is revealed.
 */
export function DiscTray({
  movie,
  width,
  height,
  spinOnOpen = false,
}: {
  movie: Movie;
  width: number;
  height: number;
  spinOnOpen?: boolean;
}) {
  const s = caseStyle(movie);
  // bumping the counter remounts the spinning layer, which restarts the animation
  const [spin, setSpin] = useState(spinOnOpen ? 1 : 0);
  const disc = Math.round(width * 0.84);
  const discs = movie.caseType === "double" ? 2 : 1;
  return (
    <div
      className="relative h-full w-full overflow-hidden rounded-r-[6px] rounded-l-[2px]"
      style={{
        width,
        height,
        background: s.color === "white" ? "#d9d9de" : s.color === "clear" ? "#3a3f48" : "#121216",
        boxShadow: "inset 0 0 0 2px rgba(255,255,255,0.06), inset 8px 0 18px rgba(0,0,0,0.55)",
      }}
      data-testid="disc-tray"
    >
      {/* moulded ridges */}
      <div className="absolute inset-3 rounded-[4px] border border-white/5" />
      <div className="absolute inset-x-6 top-4 h-6 rounded-full border border-white/5 bg-black/10" />
      <div className="absolute inset-x-6 bottom-4 h-6 rounded-full border border-white/5 bg-black/10" />
      {discs === 2 && (
        <div
          className="absolute left-1/2 rounded-full bg-[conic-gradient(from_0deg,#cfd3da,#8a90a0,#e6e9ee,#9aa0ad,#cfd3da)] opacity-70"
          style={{ width: disc, height: disc, top: `calc(50% - ${disc / 2}px - 18px)`, transform: "translateX(-46%)" }}
        />
      )}
      <button
        type="button"
        onClick={() => setSpin((n) => n + 1)}
        className="disc absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full shadow-[0_6px_18px_rgba(0,0,0,0.6)] outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        style={{ width: disc, height: disc }}
        aria-label={`Spin the ${movie.title} disc`}
        data-testid="disc"
      >
        {/* the printed face turns; the sheen and shadow stay put like real light */}
        <div
          key={spin}
          className={`disc-art absolute inset-0 overflow-hidden rounded-full ${spin > 0 ? "disc-spinning" : ""}`}
          style={{ background: movie.spine ?? "#26262c" }}
          data-testid="disc-art"
        >
          {movie.poster && (
            <img
              src={posterUrl(movie.poster, "w342")}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-90"
            />
          )}
          {movie.band && (
            <div className="absolute inset-x-0 bottom-[22%] h-[9%] opacity-90" style={{ background: movie.band }} />
          )}
          {/* text sits on dark label strips so it reads over any poster */}
          <p
            className="absolute left-1/2 top-[13%] max-w-[62%] -translate-x-1/2 rounded-[3px] bg-black/65 px-2 py-1 text-center font-heading text-[13px] font-bold leading-tight text-white"
            style={{ textShadow: "0 1px 2px rgba(0,0,0,0.5)" }}
          >
            {movie.title}
          </p>
          <p className="absolute bottom-[9%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[3px] bg-black/65 px-2 py-0.5 text-center font-mono text-[9px] uppercase tracking-[0.2em] text-white/90">
            {movie.mediaType === "tv" ? "Season set" : discs === 2 ? "Disc 1 · 2 discs" : "DVD Video"} · {movie.year}
          </p>
          <div className="absolute left-1/2 top-1/2 h-[34%] w-[34%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,#0d0d11_0_22%,rgba(220,224,230,0.85)_23%_40%,rgba(255,255,255,0.25)_41%_100%)] ring-1 ring-black/40" />
        </div>
        <div className="pointer-events-none absolute inset-0 rounded-full bg-[conic-gradient(from_210deg,transparent,rgba(255,255,255,0.18),transparent_30%,rgba(140,200,255,0.14),transparent_60%,rgba(255,180,220,0.12),transparent)]" />
      </button>
    </div>
  );
}
