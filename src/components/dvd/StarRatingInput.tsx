import { useState, type KeyboardEvent, type MouseEvent } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

const clamp = (v: number) => Math.min(5, Math.max(0.5, v));

/**
 * Five stars, half-star steps (0.5–5), like Letterboxd. Click the left half of a star for a half
 * star, the right half for a whole one; click the current rating again to clear it.
 * Keyboard: arrows step by half a star, 1–5 jump to whole stars, Backspace/Delete/0 clears.
 */
export function StarRatingInput({
  value,
  onChange,
  size = 34,
  id,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  size?: number;
  id?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value ?? 0;

  const at = (e: MouseEvent<HTMLElement>, i: number) => {
    const r = e.currentTarget.getBoundingClientRect();
    return i + (e.clientX - r.left < r.width / 2 ? 0.5 : 1);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    let next: number | null | undefined;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") next = clamp((value ?? 0) + 0.5);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = value === null || value <= 0.5 ? null : value - 0.5;
    else if (e.key === "Home") next = 0.5;
    else if (e.key === "End") next = 5;
    else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") next = null;
    else if (/^[1-5]$/.test(e.key)) next = Number(e.key);
    if (next !== undefined) {
      e.preventDefault();
      onChange(next);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div
        id={id}
        role="slider"
        tabIndex={0}
        aria-label="Rating"
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={value ?? 0}
        aria-valuetext={value === null ? "No rating" : `${value} out of 5 stars`}
        onKeyDown={onKey}
        onMouseLeave={() => setHover(null)}
        className="flex rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0D0D11]"
        data-testid="star-rating-input"
      >
        {Array.from({ length: 5 }, (_, i) => {
          const fill = Math.min(1, Math.max(0, shown - i));
          return (
            <button
              key={i}
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              className="relative cursor-pointer px-[3px] transition-transform duration-100 hover:scale-110"
              style={{ width: size + 6, height: size }}
              onMouseMove={(e) => setHover(at(e, i))}
              onClick={(e) => {
                const v = at(e, i);
                onChange(v === value ? null : v);
              }}
              data-testid={`star-${i + 1}`}
            >
              <Star size={size} strokeWidth={1.5} className="absolute left-[3px] top-0 text-white/25" />
              <span className="absolute left-[3px] top-0 overflow-hidden" style={{ width: size * fill, height: size }}>
                <Star
                  size={size}
                  strokeWidth={1.5}
                  fill="currentColor"
                  className={cn(hover !== null ? "text-[#FCD34D]" : "text-[#FBBF24]")}
                />
              </span>
            </button>
          );
        })}
      </div>
      <p className="min-w-[5.5rem] font-mono text-sm tabular-nums text-white/70" aria-hidden="true" data-testid="star-rating-value">
        {shown ? `${shown.toFixed(1)} / 5` : "No rating"}
      </p>
      {value !== null && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="font-mono text-xs uppercase tracking-[0.18em] text-white/45 underline-offset-4 transition-colors duration-150 hover:text-white hover:underline"
          data-testid="star-rating-clear"
        >
          Clear
        </button>
      )}
    </div>
  );
}
