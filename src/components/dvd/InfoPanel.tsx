import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { Movie } from "@/types/movie";
import { apiDelete } from "@/lib/api";
import { LOGS_KEY, canLog } from "@/lib/shelf";
import { CASE_LABEL, formatDate, formatRuntime } from "@/lib/dvd";
import { Stars } from "./Stars";

function Row({ label, children, testId }: { label: string; children: React.ReactNode; testId: string }) {
  return (
    <>
      <dt className="text-[#5c5045]">{label}</dt>
      <dd className="min-w-0 text-[#1f1a15]" data-testid={testId}>
        {children}
      </dd>
    </>
  );
}

/** Inside of the front cover — the printed insert with everything we know about the title. */
export function InfoPanel({ movie, onClose }: { movie: Movie; onClose?: () => void }) {
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: (id: string) => apiDelete<void>(`/logs/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: LOGS_KEY });
      toast.success("Log removed");
    },
    onError: () => toast.error("Couldn't remove that log"),
  });
  const tv = movie.mediaType === "tv";
  const diary = movie.diaryDates;
  const notes = (movie.logs ?? []).filter((l) => l.note);

  return (
    <div
      className="insert-paper relative h-full w-full overflow-y-auto rounded-l-[6px] rounded-r-[2px] px-6 pb-4 pt-5 text-[14px] text-[#2a231c]"
      data-testid="case-info-panel"
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 rounded-full p-1.5 text-[#5c5045] transition-colors duration-150 hover:bg-black/10 hover:text-black"
          aria-label="Close case"
          data-testid="case-close-button"
        >
          <X size={16} />
        </button>
      )}
      <div className="flex flex-wrap gap-1.5 pr-8">
        <span className="rounded-sm bg-[#1f1a15] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#f5efe6]" data-testid="case-info-genre">
          {movie.genre}
        </span>
        <span className="rounded-sm border border-[#1f1a15]/30 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider" data-testid="case-info-case">
          {CASE_LABEL[movie.caseType]}
        </span>
        {movie.favorite && (
          <span className="rounded-sm bg-[#EF4444] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white" data-testid="case-info-favorite">
            ★ Favorite
          </span>
        )}
        {movie.watchCount > 1 && (
          <span className="rounded-sm bg-[#10B981] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-black" data-testid="case-info-rewatch">
            Watched {movie.watchCount}x
          </span>
        )}
      </div>

      <h2 className="mt-3 font-heading text-[26px] font-bold leading-[1.05] tracking-tight text-[#14110d]" data-testid="case-info-title">
        {movie.title}
      </h2>
      <p className="mt-1 font-mono text-xs text-[#5c5045]" data-testid="case-info-year">
        {movie.year}
        {tv ? " · TV series" : ""}
        {movie.tmdbGenres.length > 0 && ` · ${movie.tmdbGenres.join(", ")}`}
      </p>

      {movie.rating !== null && (
        <div className="mt-3">
          <Stars rating={movie.rating} size={17} onPaper />
        </div>
      )}

      {movie.overview && (
        <p className="mt-3 leading-relaxed text-[#1f1a15]" data-testid="case-info-overview">
          {movie.overview}
        </p>
      )}

      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-dashed border-[#1f1a15]/25 pt-3">
        {movie.director && <Row label={tv ? "Created by" : "Director"} testId="case-info-director">{movie.director}</Row>}
        {movie.runtime !== null && <Row label="Runtime" testId="case-info-runtime">{formatRuntime(movie.runtime)}</Row>}
        {movie.studio && <Row label={tv ? "Network" : "Studio"} testId="case-info-studio">{movie.studio}</Row>}
        {diary.length > 0 && (
          <Row label={diary.length > 1 ? "Watched on" : "Watched"} testId="case-info-watched-dates">
            {diary.map(formatDate).join(" · ")}
          </Row>
        )}
        <Row label="Logged" testId="case-info-logged-date">
          {movie.source === "log" ? "Logged on this shelf " : "Added to Letterboxd "}
          {formatDate(movie.loggedDate)}
        </Row>
      </dl>

      {notes.length > 0 && (
        <div className="mt-4 space-y-2" data-testid="case-info-notes">
          {notes.map((l) => (
            <blockquote key={l.id} className="border-l-2 border-[#E50914] pl-3 italic text-[#3a3027]">
              “{l.note}”<span className="ml-2 not-italic font-mono text-[10px] text-[#5c5045]">{formatDate(l.watchedDate)}</span>
            </blockquote>
          ))}
        </div>
      )}

      {movie.logs && movie.logs.length > 0 && (
        <div className="mt-4 border-t border-dashed border-[#1f1a15]/25 pt-3" data-testid="case-info-logs">
          <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#5c5045]">Logged on this shelf</p>
          <ul className="space-y-1">
            {movie.logs.map((l) => (
              <li key={l.id} className="flex items-center gap-2 text-xs">
                <span className="font-mono">{formatDate(l.watchedDate)}</span>
                {l.rating !== null && <span className="text-[#b45309]">★ {l.rating}</span>}
                {l.rewatch && <span className="text-[#047857]">rewatch</span>}
                {canLog && <button
                  type="button"
                  onClick={() => remove.mutate(l.id)}
                  disabled={remove.isPending}
                  className="ml-auto rounded p-1 text-[#5c5045] transition-colors duration-150 hover:bg-[#E50914]/10 hover:text-[#E50914]"
                  aria-label={`Remove log from ${formatDate(l.watchedDate)}`}
                  data-testid={`case-info-remove-log-${l.id}`}
                >
                  <Trash2 size={13} />
                </button>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {movie.letterboxdUri && (
          <a href={movie.letterboxdUri} target="_blank" rel="noreferrer" className="font-semibold text-[#b91c1c] underline-offset-2 hover:underline" data-testid="case-info-letterboxd-link">
            Letterboxd →
          </a>
        )}
        {movie.tmdbId !== null && (
          <a
            href={`https://www.themoviedb.org/${movie.mediaType}/${movie.tmdbId}`}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-[#0369a1] underline-offset-2 hover:underline"
            data-testid="case-info-tmdb-link"
          >
            TMDB →
          </a>
        )}
      </div>
    </div>
  );
}
