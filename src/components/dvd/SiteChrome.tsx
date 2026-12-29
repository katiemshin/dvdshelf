import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";
import { canLog } from "@/lib/shelf";

const LINKS = [
  { to: "/", label: "Shelf", testId: "nav-shelf" },
  { to: "/timeline", label: "Diary timeline", testId: "nav-timeline" },
  // logging needs the local dev server, so the built site doesn't offer it
  ...(canLog ? [{ to: "/log", label: "Log a film", testId: "nav-log" }] : []),
];

export function SiteNav() {
  return (
    <nav className="mb-10 flex items-center gap-1" aria-label="Main" data-testid="site-nav">
      {LINKS.map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          end
          data-testid={l.testId}
          className={({ isActive }) =>
            cn(
              "rounded-full px-4 py-1.5 font-mono text-xs uppercase tracking-[0.18em] transition-colors duration-150",
              isActive ? "bg-white text-black" : "text-white/55 hover:bg-white/10 hover:text-white",
            )
          }
        >
          {l.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer
      className="mt-16 flex flex-wrap items-center gap-4 border-t border-white/10 pt-6 text-xs text-white/50"
      data-testid="tmdb-attribution"
    >
      <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer" aria-label="TMDB">
        <img src={`${import.meta.env.BASE_URL}tmdb-logo.svg`} alt="TMDB logo" className="h-4" />
      </a>
      <p>
        This product uses the TMDB API but is not endorsed or certified by TMDB. Posters and metadata from{" "}
        <a href="https://www.themoviedb.org/" className="underline hover:text-white" target="_blank" rel="noreferrer">
          The Movie Database
        </a>
        . Watch history from my Letterboxd export.
      </p>
    </footer>
  );
}
