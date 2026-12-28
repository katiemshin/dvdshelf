import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Movie } from "@/types/movie";
import { CASE_HEIGHT, spineWidth } from "@/lib/dvd";
import { DvdSpine } from "./DvdSpine";

const GAP = 2;
const PAD = 24;
const MAX_PER_SHELF = 60;

/** Greedy-pack spines into shelves that fit the measured width. */
function pack(list: Movie[], width: number): Movie[][] {
  const rows: Movie[][] = [];
  let row: Movie[] = [];
  let used = 0;
  for (const m of list) {
    const w = spineWidth(m.caseType) + GAP;
    if (row.length && (used + w > width - PAD * 2 || row.length >= MAX_PER_SHELF)) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push(m);
    used += w;
  }
  if (row.length) rows.push(row);
  return rows;
}

interface Props {
  movies: Movie[];
  onOpen: (m: Movie, rect: DOMRect) => void;
  pulledId?: string | null;
  /** Ids shown with a "watched" tab (timeline diary entries). */
  watchedIds?: Set<string>;
  testId?: string;
  compact?: boolean;
}

export function Shelves({ movies, onOpen, pulledId, watchedIds, testId = "shelves", compact }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1100);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rows = useMemo(() => pack(movies, width), [movies, width]);

  return (
    <div ref={ref} data-testid={testId}>
      {rows.map((row, i) => (
        <section
          key={i}
          className="shelf-row relative"
          style={{ containIntrinsicSize: `auto ${CASE_HEIGHT + (compact ? 40 : 64)}px` }}
          data-testid={`${testId}-row-${i}`}
          aria-label={`Shelf ${i + 1}`}
        >
          <div
            className="flex items-end bg-[linear-gradient(180deg,#0f0c0a,#1a1410_70%,#1f1813)] pt-6"
            style={{ gap: GAP, paddingLeft: PAD, paddingRight: PAD }}
          >
            {row.map((m, j) => (
              <DvdSpine
                key={`${m.id}-${j}`}
                movie={m}
                onOpen={onOpen}
                pulled={pulledId === m.id}
                watched={watchedIds?.has(m.id)}
              />
            ))}
          </div>
          <div className="relative h-4 border-t border-[#4a382c] border-b border-b-[#130d0a] bg-[linear-gradient(180deg,#3a2b20,#2b2019)] shadow-[0_12px_24px_rgba(0,0,0,0.8)]">
            <span className="absolute right-3 top-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-[#8a6f5a]">
              {String(i + 1).padStart(2, "0")}
            </span>
          </div>
          <div className={compact ? "h-4" : "h-10"} />
        </section>
      ))}
    </div>
  );
}
