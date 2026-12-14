import { Link } from "react-router-dom";
import MatchStatusBadge from "./MatchStatusBadge";
import type { MatchWithTeams } from "@/lib/supabase-helpers";
import { format } from "date-fns";

const roundLabels: Record<string, string> = {
  playoff: "Playoff",
  semi_final: "Semi Final",
  final: "Final",
};

export default function MatchCard({ match }: { match: MatchWithTeams }) {
  const statusStr = match.status as string;
  const isLive =
    statusStr === "live" || statusStr === "halftime" || statusStr === "paused";
  const isNotStarted = statusStr === "not_started";

  const homeName = match.home_team?.name ?? "Deleted Team";
  const awayName = match.away_team?.name ?? "Deleted Team";

  const competitionTag =
    match.match_type === "cup"
      ? `Cup${match.round ? ` — ${roundLabels[match.round] ?? match.round}` : ""}${
          match.leg ? ` (Leg ${match.leg})` : ""
        }`
      : null;

  return (
    <Link
      to={`/match/${match.id}`}
      className="block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <article
        className={`scoreboard-ticket rounded-lg p-4 transition-colors hover:border-foreground/30 ${
          isLive ? "border-destructive/50" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
            <time dateTime={match.match_date}>
              {format(new Date(match.match_date), "EEE, d MMM yyyy, HH:mm")}
            </time>
            {competitionTag && (
              <span className="px-1.5 py-0.5 rounded bg-secondary text-foreground font-medium">
                {competitionTag}
              </span>
            )}
          </div>
          <MatchStatusBadge status={match.status} />
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          {/* Home Club */}
          <p className="font-semibold text-sm sm:text-base text-right text-foreground truncate">
            {homeName}
          </p>

          {/* Scoreboard Box */}
          <div
            className={`px-3 py-1 rounded font-display text-2xl sm:text-3xl font-bold tabular-nums tracking-tight min-w-[76px] text-center ${
              isLive
                ? "bg-destructive text-destructive-foreground"
                : isNotStarted
                ? "bg-secondary text-muted-foreground"
                : "bg-secondary text-foreground"
            }`}
          >
            {isNotStarted
              ? "vs"
              : `${match.home_score ?? 0} – ${match.away_score ?? 0}`}
          </div>

          {/* Away Club */}
          <p className="font-semibold text-sm sm:text-base text-left text-foreground truncate">
            {awayName}
          </p>
        </div>
      </article>
    </Link>
  );
}