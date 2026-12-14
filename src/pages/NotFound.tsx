import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Calendar, Trophy } from "lucide-react";

export default function NotFound() {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className="py-12 sm:py-20 flex items-center justify-center">
      <section
        aria-labelledby="not-found-heading"
        className="scoreboard-ticket rounded-lg p-6 sm:p-10 max-w-lg w-full text-center space-y-5"
      >
        <div className="inline-flex items-center justify-center px-3 py-1 rounded bg-secondary font-display text-2xl font-extrabold tabular-nums text-foreground">
          404
        </div>

        <div className="space-y-2">
          <h1
            id="not-found-heading"
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground"
          >
            Page not on the programme
          </h1>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            The route{" "}
            <code className="px-1.5 py-0.5 rounded bg-secondary text-foreground font-mono text-xs">
              {location.pathname}
            </code>{" "}
            does not match any fixture, club, or season page.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-md bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to matchday home
          </Link>

          <Link
            to="/matches"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-md bg-secondary text-foreground text-sm font-semibold hover:bg-secondary/80 transition-colors"
          >
            <Calendar className="h-4 w-4" aria-hidden="true" />
            Fixtures
          </Link>

          <Link
            to="/standings"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-md bg-secondary text-foreground text-sm font-semibold hover:bg-secondary/80 transition-colors"
          >
            <Trophy className="h-4 w-4" aria-hidden="true" />
            Table
          </Link>
        </div>
      </section>
    </div>
  );
}
