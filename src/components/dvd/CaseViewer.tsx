import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { Movie } from "@/types/movie";
import { CASE_HEIGHT, COVER_WIDTH, spineWidth } from "@/lib/dvd";
import { SpineFace } from "./DvdSpine";
import { DvdCover } from "./DvdCover";
import { DiscTray } from "./DiscTray";
import { InfoPanel } from "./InfoPanel";

type Phase = "pull" | "opening" | "open" | "closing";
const EASE = [0.2, 0.8, 0.25, 1] as const;

function useLayout(movie: Movie) {
  return useMemo(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mobile = vw < 760;
    const S = mobile
      ? Math.min(1.5, (vh * 0.5) / CASE_HEIGHT, (vw * 0.62) / COVER_WIDTH)
      : Math.min(2.1, (vh * 0.86) / CASE_HEIGHT, (vw * 0.94) / (2 * COVER_WIDTH));
    const FW = COVER_WIDTH * S;
    const FH = CASE_HEIGHT * S;
    // on desktop the closed case lands on the right half so the opened cover fills the left
    const cx = mobile ? vw / 2 : vw / 2 + FW / 2;
    const cy = vh / 2;
    return { vw, vh, mobile, S, FW, FH, D: spineWidth(movie.caseType) * S, cx, cy };
  }, [movie.caseType]);
}

/**
 * Full-screen "case in hand": the case slides off the shelf, turns to its cover,
 * then the cover swings open on its hinge — insert info on the left, disc on the right.
 */
function OpenCase({ movie, rect, onClosed }: { movie: Movie; rect?: DOMRect; onClosed: () => void }) {
  const reduce = useReducedMotion();
  const L = useLayout(movie);
  const [phase, setPhase] = useState<Phase>(reduce ? "open" : "pull");
  const closeRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setPhase((p) => (p === "closing" ? p : "closing")), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [close]);

  useEffect(() => {
    if (phase === "open") closeRef.current?.focus();
  }, [phase]);

  // computed once: keyframe arrays must keep identity across re-renders or motion restarts them
  const [motionProps] = useState(() => {
    if (!rect) {
      return {
        initial: { x: 0, y: 20, scale: 0.9, rotateY: 0, opacity: 0 },
        animate: { x: 0, y: 0, scale: 1, rotateY: 0, opacity: 1 },
        transition: { duration: 0.35, ease: EASE },
      };
    }
    const x = rect.left + rect.width / 2 - L.cx;
    const y = rect.top + rect.height / 2 - L.cy;
    const s0 = 1 / L.S;
    return {
      initial: { x, y, scale: s0, rotateY: 90, opacity: 1 },
      // 1) slide up off the shelf  2) carry to centre while turning to face you
      animate: { x: [x, x, 0], y: [y, y - 46, 0], scale: [s0, s0 * 1.04, 1], rotateY: [90, 90, 0], opacity: 1 },
      transition: { duration: 0.95, times: [0, 0.3, 1], ease: EASE },
    };
  });

  const spread = L.mobile ? null : { left: L.cx - L.FW / 2 - L.FW, top: L.cy - L.FH / 2 };

  return (
    <div
      className="fixed inset-0 z-[60]"
      role="dialog"
      aria-modal="true"
      aria-label={`${movie.title} (${movie.year})`}
      data-testid="open-case-dialog"
      data-phase={phase}
    >
      <motion.div
        className="absolute inset-0 bg-black/70 backdrop-blur-[3px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: phase === "closing" ? 0 : 1 }}
        transition={{ duration: phase === "closing" ? 0.25 : 0.6 }}
        onClick={() => phase === "open" && close()}
        data-testid="open-case-backdrop"
      />

      {(phase === "pull" || phase === "opening") && (
        <div className="pointer-events-none absolute inset-0" style={{ perspective: 1800 }}>
          <motion.div
            className="absolute"
            style={{
              left: L.cx - L.FW / 2,
              top: L.cy - L.FH / 2,
              width: L.FW,
              height: L.FH,
              transformStyle: "preserve-3d",
            }}
            initial={motionProps.initial}
            animate={motionProps.animate}
            transition={motionProps.transition}
            onAnimationComplete={() => phase === "pull" && setPhase(L.mobile ? "open" : "opening")}
            data-testid="pull-out-case"
          >
            {/* disc tray, just behind the cover */}
            <div className="absolute inset-0" style={{ transform: `translateZ(${L.D / 2 - 1}px)`, backfaceVisibility: "hidden" }}>
              <DiscTray movie={movie} width={L.FW} height={L.FH} />
            </div>
            {/* front cover on a left hinge; its back is the info insert */}
            <div className="absolute inset-0" style={{ transform: `translateZ(${L.D / 2}px)`, transformStyle: "preserve-3d" }}>
              <motion.div
                className="absolute inset-0"
                style={{ transformOrigin: "left center", transformStyle: "preserve-3d" }}
                initial={{ rotateY: 0 }}
                animate={{ rotateY: phase === "opening" ? -180 : 0 }}
                transition={{ duration: 0.8, ease: [0.45, 0, 0.2, 1] }}
                onAnimationComplete={() => phase === "opening" && setPhase("open")}
              >
                <div className="absolute inset-0" style={{ backfaceVisibility: "hidden" }}>
                  <DvdCover movie={movie} width={L.FW} size="w500" testId="pull-out-cover" />
                </div>
                <div className="absolute inset-0" style={{ transform: "rotateY(180deg)", backfaceVisibility: "hidden" }}>
                  <InfoPanel movie={movie} />
                </div>
              </motion.div>
            </div>
            {/* spine, the left side of the case */}
            <div
              className="absolute top-0"
              style={{
                width: L.D,
                height: L.FH,
                left: (L.FW - L.D) / 2,
                transform: `rotateY(-90deg) translateZ(${L.FW / 2}px)`,
                backfaceVisibility: "hidden",
              }}
            >
              <div
                className="relative origin-top-left"
                style={{ width: spineWidth(movie.caseType), height: CASE_HEIGHT, transform: `scale(${L.S})` }}
              >
                <SpineFace movie={movie} />
              </div>
            </div>
            <div
              className="absolute inset-0 rounded-[5px] bg-[#0b0b0e]"
              style={{ transform: `rotateY(180deg) translateZ(${L.D / 2}px)`, backfaceVisibility: "hidden" }}
            />
          </motion.div>
        </div>
      )}

      {(phase === "open" || phase === "closing") && (
        <motion.div
          ref={closeRef}
          tabIndex={-1}
          className="absolute outline-none"
          style={
            spread
              ? { left: spread.left, top: spread.top, width: L.FW * 2, height: L.FH }
              : { inset: 0, overflowY: "auto" }
          }
          initial={{ opacity: phase === "open" && reduce ? 0 : 1, scale: 1 }}
          animate={phase === "closing" ? { opacity: 0, scale: 0.96, y: 12 } : { opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.25, ease: EASE }}
          onAnimationComplete={() => phase === "closing" && onClosed()}
          data-testid="open-case-spread"
        >
          {spread ? (
            <div className="flex h-full shadow-[0_40px_80px_-20px_rgba(0,0,0,0.9)]">
              <div style={{ width: L.FW, height: L.FH }}>
                <InfoPanel movie={movie} onClose={close} />
              </div>
              {/* hinge */}
              <div className="w-0 shadow-[0_0_0_1px_rgba(0,0,0,0.6)]" />
              <div className="relative" style={{ width: L.FW, height: L.FH }}>
                <DiscTray movie={movie} width={L.FW} height={L.FH} spinOnOpen={!reduce} />
              </div>
            </div>
          ) : (
            <div className="relative mx-auto flex min-h-full max-w-md flex-col gap-4 px-4 py-6" onClick={(e) => e.target === e.currentTarget && close()}>
              <div className="mx-auto">
                <DiscTray movie={movie} width={Math.min(260, L.vw - 64)} height={Math.min(260, L.vw - 64) * 1.1} spinOnOpen={!reduce} />
              </div>
              <div className="overflow-hidden rounded-[6px]">
                <InfoPanel movie={movie} onClose={close} />
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}

/** Shared open-a-case behaviour for any page. Resolves the movie by id so it stays fresh after logging. */
export function useCaseViewer(list: Movie[]): {
  openCase: (m: Movie, rect?: DOMRect) => void;
  pulledId: string | null;
  viewer: ReactNode;
} {
  const [open, setOpen] = useState<{ id: string; rect?: DOMRect; snapshot: Movie } | null>(null);
  const openCase = useCallback((m: Movie, rect?: DOMRect) => setOpen({ id: m.id, rect, snapshot: m }), []);
  const movie = open ? (list.find((m) => m.id === open.id) ?? open.snapshot) : null;

  const viewer =
    open && movie ? (
      <OpenCase key={open.id} movie={movie} rect={open.rect} onClosed={() => setOpen(null)} />
    ) : null;

  return { openCase, pulledId: open?.rect ? open.id : null, viewer };
}
