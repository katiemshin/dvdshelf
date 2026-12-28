import { Star, StarHalf } from "lucide-react";

/** `onPaper` darkens the stars and score for the light insert, where pale yellow washes out. */
export function Stars({ rating, size = 16, onPaper = false }: { rating: number; size?: number; onPaper?: boolean }) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  return (
    <span
      className={`inline-flex items-center gap-0.5 ${onPaper ? "text-[#c2410c]" : "text-[#FBBF24]"}`}
      aria-label={`${rating} out of 5 stars`}
      data-testid="star-rating"
    >
      {Array.from({ length: full }, (_, i) => (
        <Star key={i} size={size} fill="currentColor" strokeWidth={0} />
      ))}
      {half && <StarHalf size={size} fill="currentColor" strokeWidth={0} />}
      <span className={`ml-1.5 font-mono text-xs ${onPaper ? "text-[#5c5045]" : "text-white/60"}`}>{rating.toFixed(1)}</span>
    </span>
  );
}
