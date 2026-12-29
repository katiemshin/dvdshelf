import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import type { Movie } from "@/types/movie";
import { formatDate, posterUrl } from "@/lib/dvd";
import { canLog } from "@/lib/shelf";
import { DvdCover } from "./DvdCover";

function useViewportWidth() {
  const [w, setW] = useState(() => window.innerWidth);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return w;
}

/** A soft contact shadow so objects sit on the board instead of floating above it. */
function ContactShadow({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute -bottom-1.5 left-1/2 h-4 -translate-x-1/2 rounded-[50%] bg-black/70 blur-md ${className}`}
    />
  );
}

/** A favourite case standing face-out on the board, with a gold sticker. */
function FavoriteStand({ movie, width, lean, onOpen }: { movie: Movie; width: number; lean: number; onOpen: Props["onOpen"] }) {
  return (
    <button
      type="button"
      onClick={(e) => onOpen(movie, e.currentTarget.getBoundingClientRect())}
      className="group relative shrink-0 outline-none"
      style={{ transform: `rotate(${lean}deg)` }}
      aria-label={`Favorite: ${movie.title} (${movie.year})`}
      title={`${movie.title} (${movie.year})`}
      data-testid={`favorite-card-${movie.id}`}
    >
      <ContactShadow className="w-[92%]" />
      <div className="relative transition-transform duration-300 ease-out group-hover:-translate-y-2 group-focus-visible:-translate-y-2">
        <DvdCover movie={movie} width={width} size="w342" hideFavoriteBadge />
        <span
          className="absolute -right-2.5 -top-2.5 flex h-11 w-11 rotate-12 flex-col items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#fde68a,#f59e0b_60%,#b45309)] text-[#3b1d00] shadow-[0_3px_8px_rgba(0,0,0,0.55)] ring-1 ring-[#78350f]/40"
          aria-hidden="true"
          data-testid="favorite-gold-sticker"
        >
          <span className="text-[13px] leading-none">★</span>
          <span className="mt-0.5 font-mono text-[7px] font-bold uppercase leading-none tracking-wider">Fav</span>
        </span>
        <div className="pointer-events-none absolute inset-0 rounded-[5px] ring-2 ring-transparent transition-shadow duration-150 group-focus-visible:ring-white/70" />
      </div>
    </button>
  );
}

/** Rabbit-ear antenna on a little dome. */
function Antenna() {
  return (
    <div aria-hidden="true" className="relative mx-auto h-[64px] w-[180px]">
      <span className="absolute bottom-2 left-1/2 h-[78px] w-[2px] origin-bottom -translate-x-1/2 -rotate-[32deg] rounded-full bg-gradient-to-t from-[#9ca3af] to-[#e5e7eb]">
        <span className="absolute -left-[3px] -top-1 h-2 w-2 rounded-full bg-[#e5e7eb]" />
      </span>
      <span className="absolute bottom-2 left-1/2 h-[70px] w-[2px] origin-bottom -translate-x-1/2 rotate-[28deg] rounded-full bg-gradient-to-t from-[#9ca3af] to-[#e5e7eb]">
        <span className="absolute -left-[3px] -top-1 h-2 w-2 rounded-full bg-[#e5e7eb]" />
      </span>
      <span className="absolute bottom-0 left-1/2 h-4 w-14 -translate-x-1/2 rounded-t-full bg-[radial-gradient(circle_at_40%_30%,#3f3f46,#18181b)]" />
    </div>
  );
}

const CHANNEL_NUMBERS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
/** Dial angle for channel slot i: a 300° sweep, like a VHF selector. */
const dialAngle = (i: number) => -150 + (300 / (CHANNEL_NUMBERS.length - 1)) * i;

/** Mechanical VHF channel selector: tick marks round a ridged knob with a pointer (no printed text). */
function ChannelDial({ size, index, count, label, onTurn }: { size: number; index: number; count: number; label: string; onTurn: () => void }) {
  const r = size * 0.42;
  return (
    <button
      type="button"
      onClick={onTurn}
      disabled={count < 2}
      className="tv-dial group relative shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      style={{ width: size, height: size }}
      aria-label={label}
      title="Change channel"
      data-testid="tv-channel-dial"
    >
      {CHANNEL_NUMBERS.map((n, i) => (
        <span
          key={n}
          aria-hidden="true"
          className={`absolute left-1/2 top-1/2 h-[5px] w-[2px] rounded-full ${i < count ? "bg-[#2a2d33]/70" : "bg-[#2a2d33]/25"}`}
          style={{ transform: `translate(-50%, -50%) rotate(${dialAngle(i)}deg) translateY(${-r}px)` }}
        />
      ))}
      <span
        aria-hidden="true"
        className="tv-knob absolute left-1/2 top-1/2 transition-transform duration-300 ease-out group-active:scale-95"
        style={{ width: size * 0.6, height: size * 0.6, transform: `translate(-50%, -50%) rotate(${dialAngle(index)}deg)` }}
      >
        <span className="absolute left-1/2 top-[6%] h-[38%] w-[3px] -translate-x-1/2 rounded-full bg-[#f4f4f5] shadow-[0_0_2px_rgba(0,0,0,0.6)]" />
      </span>
    </button>
  );
}

/**
 * Silver analogue CRT set. Each channel on the dial (2–13) is one of the latest watches, newest on
 * channel 2; turning the dial flips to the next with a burst of static. Clicking the picture pulls
 * that case off the shelf.
 */
function RetroTv({ channels, width, onOpen }: { channels: Movie[]; width: number; onOpen: Props["onOpen"] }) {
  const [ch, setCh] = useState(0);
  const count = Math.min(channels.length, CHANNEL_NUMBERS.length);
  const index = count ? ch % count : 0;
  const movie = channels[index] ?? null;
  // Lay out in pixels so the controls always fit inside the cabinet at any width:
  // cabinet padding, then the bezelled screen, a gap, and a fixed-width control panel.
  const pad = Math.round(width * 0.04);
  const gap = Math.round(width * 0.03);
  const panelW = Math.round(width * 0.17);
  const BEZEL = 12;
  const screenW = width - pad * 2 - gap - panelW - BEZEL * 2;
  const screenH = Math.round(screenW * 0.78);
  const dialSize = Math.round(panelW * 0.92);
  const glow = movie?.band ?? "#f5d0a9";
  const caption = movie ? (movie.watchedDate ? `Watched ${formatDate(movie.watchedDate)}` : `Added ${formatDate(movie.loggedDate)}`) : "";
  const dialLabel = movie
    ? `Change channel. Now on channel ${CHANNEL_NUMBERS[index]}: ${movie.title}`
    : "Change channel";

  return (
    <div className="relative" style={{ width }} data-testid="retro-tv">
      <Antenna />
      <div
        className="tv-silver relative flex items-stretch rounded-[26px] shadow-[0_24px_40px_-18px_rgba(0,0,0,0.95),inset_0_2px_0_rgba(255,255,255,0.75),inset_0_-4px_0_rgba(0,0,0,0.25),inset_0_0_0_1px_rgba(0,0,0,0.15)]"
        style={{ padding: pad, gap }}
      >
        {/* thick rounded bezel around a bulging tube */}
        <div className="shrink-0 rounded-[26px] bg-[linear-gradient(180deg,#1b1c1f,#0b0b0c)] shadow-[inset_0_3px_8px_rgba(0,0,0,0.95),0_1px_0_rgba(255,255,255,0.5)]" style={{ padding: BEZEL }}>
          <button
            type="button"
            disabled={!movie}
            onClick={(e) => movie && onOpen(movie, e.currentTarget.getBoundingClientRect())}
            className="crt-screen relative block overflow-hidden rounded-[22%/26%] bg-[#141210] outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            style={{ width: screenW, height: screenH, boxShadow: `0 0 80px 8px ${glow}33` } as CSSProperties}
            aria-label={movie ? `On TV: ${movie.title} (${movie.year}). Open the case` : "TV, no signal"}
            data-testid="tv-screen"
          >
            {movie?.poster ? (
              <img
                key={movie.id}
                src={posterUrl(movie.poster, "w500")}
                alt=""
                className="crt-picture absolute inset-0 h-full w-full object-cover object-[50%_25%]"
              />
            ) : (
              <div className="crt-static absolute inset-0" />
            )}
            {/* tube effects: grain, scanlines, a slow rolling bar, phosphor bloom */}
            <div aria-hidden="true" className="crt-grain pointer-events-none absolute -inset-[50%]" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.32)_0_1px,transparent_1px_3px)]" />
            <div aria-hidden="true" className="crt-roll pointer-events-none absolute inset-x-0 h-[22%]" />
            {/* static burst whenever the channel changes (and when the set first warms up) */}
            <div key={`static-${index}`} aria-hidden="true" className="crt-static crt-switch pointer-events-none absolute inset-0" />
            {/* curved glass: deep corner shading, inner shadow and a soft window reflection */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(110%_100%_at_50%_45%,transparent_50%,rgba(0,0,0,0.85)_100%)]" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_28px_6px_rgba(0,0,0,0.8)]" />
            <div aria-hidden="true" className="pointer-events-none absolute left-[8%] top-[5%] h-[38%] w-[55%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(255,255,255,0.20),transparent)] blur-[2px]" />
            {movie && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[40%] bg-gradient-to-t from-black/75 via-black/35 to-transparent" />}
            {movie && (
              <span className="absolute inset-x-[9%] bottom-[9%] text-left">
                <span className="tv-caption block truncate font-heading text-[15px] font-bold leading-tight">{movie.title}</span>
                <span className="tv-caption block font-heading text-[11px] font-semibold opacity-85">{caption}</span>
              </span>
            )}
          </button>
        </div>
        {/* control panel: channel selector, fine-tuning knob, perforated speaker, power lamp */}
        <div className="flex shrink-0 flex-col items-center justify-between py-1" style={{ width: panelW }}>
          <ChannelDial size={dialSize} index={index} count={count} label={dialLabel} onTurn={() => setCh((c) => (c + 1) % Math.max(1, count))} />
          <span aria-hidden="true" className="tv-knob tv-knob-ridged" style={{ width: panelW * 0.42, height: panelW * 0.42 }} />
          <span aria-hidden="true" className="tv-grille h-[30%] w-[78%] rounded-[10px]" />
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#ef4444] shadow-[0_0_6px_2px_rgba(239,68,68,0.7)]" />
        </div>
      </div>
      {/* chrome skirt and stubby feet */}
      <div aria-hidden="true" className="mx-auto h-[5px] w-[92%] rounded-b-[6px] bg-[linear-gradient(180deg,#9aa0a8,#5b6068)]" />
      <div aria-hidden="true" className="mx-auto flex w-[78%] justify-between">
        <span className="h-2 w-8 rounded-b-md bg-[#2a2c31]" />
        <span className="h-2 w-8 rounded-b-md bg-[#2a2c31]" />
      </div>
    </div>
  );
}

/**
 * A 2000s DVD player under the TV. Locally it's the way into Log a film (the tray ejects on hover);
 * on the built site, where logging isn't available, it just shows the title count.
 */
function DvdPlayer({ width, total }: { width: number; total: number }) {
  const compact = width < 380; // phones: drop the small transport buttons so the display fits
  const body = (
    <>
      {/* disc tray: slides out toward you on hover, showing a disc */}
      <span className={`relative block h-[14px] shrink-0 ${compact ? "w-[22%]" : "w-[34%]"}`}>
        <span className="dvd-tray absolute inset-x-0 top-0 h-full overflow-hidden rounded-[3px] border border-black/80 bg-[linear-gradient(180deg,#0c0c0e,#1d1d22)] shadow-[inset_0_1px_2px_rgba(0,0,0,0.9)]">
          <span className="dvd-tray-disc absolute left-1/2 top-[3px] h-[28px] w-[28px] -translate-x-1/2 rounded-full bg-[conic-gradient(from_30deg,#d4d4d8,#a1a1aa,#f4f4f5,#93c5fd,#d4d4d8,#f9a8d4,#d4d4d8)] opacity-0" />
        </span>
      </span>
      {/* vacuum-fluorescent display */}
      <span className="vfd mx-3 flex h-[30px] min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[4px] border border-black/70 bg-[#120b02] px-2 font-mono text-[12px] font-bold uppercase tracking-[0.16em]">
        {canLog ? (
          <>
            <span className="vfd-text">▶ Log a film</span>
            <span className="vfd-blink vfd-text">▮</span>
          </>
        ) : (
          <span className="vfd-text">{total} titles</span>
        )}
      </span>
      {/* buttons */}
      <span aria-hidden="true" className="flex shrink-0 items-center gap-1.5">
        {(compact ? [] : ["⏏", "▶", "■"]).map((g) => (
          <span key={g} className="flex h-[18px] w-[22px] items-center justify-center rounded-[3px] bg-[linear-gradient(180deg,#3f3f46,#27272a)] text-[8px] text-white/60 shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_1px_2px_rgba(0,0,0,0.6)]">
            {g}
          </span>
        ))}
        <span className="ml-1.5 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[radial-gradient(circle_at_40%_35%,#52525b,#18181b)] shadow-[0_1px_2px_rgba(0,0,0,0.7)]">
          <span className="dvd-led h-1.5 w-1.5 rounded-full bg-[#f59e0b] shadow-[0_0_5px_1px_rgba(245,158,11,0.8)]" />
        </span>
      </span>
    </>
  );
  const cls =
    "dvd-player group relative flex h-[58px] items-center rounded-[6px] px-4 shadow-[0_14px_24px_-10px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.14),inset_0_-2px_0_rgba(0,0,0,0.5)] bg-[linear-gradient(180deg,#34343b_0%,#1f1f24_45%,#151518_100%)]";
  return (
    <div className="relative" style={{ width }} data-testid="dvd-player">
      <ContactShadow className="w-[96%]" />
      {canLog ? (
        <Link to="/log" className={`${cls} outline-none focus-visible:ring-2 focus-visible:ring-[#5eead4]/80`} aria-label="Log a film" data-testid="dvd-player-log-link">
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
      {/* brand strip and feet */}
      <span aria-hidden="true" className="pointer-events-none absolute left-4 top-[5px] font-mono text-[7px] font-bold uppercase tracking-[0.3em] text-white/35">
        Shelftone · DVD
      </span>
      <div aria-hidden="true" className="mx-auto flex w-[88%] justify-between">
        <span className="h-[5px] w-6 rounded-b bg-black" />
        <span className="h-[5px] w-6 rounded-b bg-black" />
      </div>
    </div>
  );
}

interface Props {
  favorites: Movie[];
  /** Latest watches, newest first; the TV's channels. */
  channels: Movie[];
  total: number;
  onOpen: (m: Movie, rect?: DOMRect) => void;
}

/**
 * The top of the cabinet: TV on a DVD player in the middle, favourites standing face-out around it,
 * all resting on the shelf's top board (the shelves continue directly below).
 */
export function MediaConsole({ favorites, channels, total, onOpen }: Props) {
  const vw = useViewportWidth();
  const wide = vw >= 1024;
  const tvW = vw >= 1280 ? 430 : wide ? 360 : Math.min(400, vw - 56);
  const favW = vw >= 1280 ? 150 : wide ? 118 : Math.min(140, Math.floor((vw - 88) / 2));
  const left = favorites.slice(0, Math.ceil(favorites.length / 2));
  const right = favorites.slice(Math.ceil(favorites.length / 2));
  const leans = [-1.6, 0.8, -0.8, 1.6];

  return (
    <section aria-label="TV, DVD player and favorites" className="relative" data-testid="media-console">
      {/* warm wall light behind the set */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 top-[10%] bg-[radial-gradient(45%_70%_at_50%_70%,rgba(255,214,170,0.07),transparent_70%)]" />
      <div className="relative grid items-end gap-x-8 gap-y-6 px-4 sm:px-6 lg:grid-cols-[1fr_auto_1fr] xl:gap-x-12">
        <div className="order-2 flex items-end justify-center gap-5 lg:order-1 lg:justify-end xl:gap-7" data-testid="favorites-left">
          {left.map((m, i) => (
            <FavoriteStand key={m.id} movie={m} width={favW} lean={leans[i]} onOpen={onOpen} />
          ))}
        </div>
        <div className="order-1 flex flex-col items-center lg:order-2">
          <RetroTv channels={channels} width={tvW} onOpen={onOpen} />
          <DvdPlayer width={Math.round(tvW * 0.96)} total={total} />
        </div>
        <div className="order-3 flex items-end justify-center gap-5 lg:justify-start xl:gap-7" data-testid="favorites-right">
          {right.map((m, i) => (
            <FavoriteStand key={m.id} movie={m} width={favW} lean={leans[i + left.length]} onOpen={onOpen} />
          ))}
        </div>
      </div>
      {!wide && favorites.length > 0 && (
        <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-[0.25em] text-white/40">★ Favorites</p>
      )}
      {/* the cabinet's top board: a lit top face, then the front edge, then the shelves below */}
      <div aria-hidden="true" className="relative mt-1">
        <div className="h-3 bg-[linear-gradient(180deg,#6b4f3a,#4a382c)]" />
        <div className="h-5 border-t border-[#7a5c45] bg-[linear-gradient(180deg,#3a2b20,#2b2019)] shadow-[0_6px_14px_rgba(0,0,0,0.75)]" />
      </div>
    </section>
  );
}
