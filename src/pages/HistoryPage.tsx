import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { fetchAllCompetitions } from "@/lib/supabase-helpers";
import { Trophy, Shield, Star, ArrowRight } from "lucide-react";

export default function HistoryPage() {
  const { data: competitions, isLoading } = useQuery({
    queryKey: ["all-competitions"],
    queryFn: fetchAllCompetitions,
  });

  if (isLoading) {
    return (
      <div
        className="flex items-center justify-center h-64"
        role="status"
        aria-label="Loading competition history"
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
          Past Seasons &amp; Archive
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Final league tables, cup winners and match results from every edition
        </p>
      </header>

      <div className="grid gap-3">
        {competitions?.map((c) => {
          const isActive = c.status === "active";

          return (
            <Link
              key={c.id}
              to={`/history/${c.id}`}
              className="block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <article
                className={`scoreboard-ticket rounded-lg p-5 transition-colors hover:border-foreground/30 ${
                  isActive ? "border-primary/40" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-2xl font-bold text-foreground truncate">
                        {c.name}
                      </h2>
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded shrink-0 ${
                          isActive
                            ? "bg-primary text-primary-foreground"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {isActive ? "Current season" : "Completed"}
                      </span>
                    </div>

                    <p className="text-xs font-medium text-muted-foreground">
                      {c.format} format
                    </p>

                    {!isActive && (
                      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 border-t border-border text-xs">
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <Shield
                            className="h-3.5 w-3.5 text-foreground shrink-0"
                            aria-hidden="true"
                          />
                          League champions:{" "}
                          <strong className="font-semibold text-foreground">
                            {c.league_winner?.name ?? "View standings"}
                          </strong>
                        </span>

                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <Star
                            className="h-3.5 w-3.5 text-foreground shrink-0"
                            aria-hidden="true"
                          />
                          Cup champions:{" "}
                          <strong className="font-semibold text-foreground">
                            {c.cup_winner?.name ?? "View bracket"}
                          </strong>
                        </span>
                      </div>
                    )}

                    {isActive && (
                      <p className="text-xs font-medium text-primary pt-1">
                        Season in progress — open live standings and fixtures
                      </p>
                    )}
                  </div>

                  <span
                    className="min-h-[44px] min-w-[44px] rounded-md bg-secondary/70 flex items-center justify-center text-foreground shrink-0"
                    aria-hidden="true"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </article>
            </Link>
          );
        })}
      </div>

      {(!competitions || competitions.length === 0) && (
        <div className="scoreboard-ticket rounded-lg text-center py-14 px-4">
          <Trophy
            className="h-10 w-10 mx-auto text-muted-foreground mb-3"
            aria-hidden="true"
          />
          <h2 className="text-xl font-bold text-foreground">
            No seasons recorded yet
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Completed and active competitions will appear in this archive.
          </p>
        </div>
      )}
    </div>
  );
}