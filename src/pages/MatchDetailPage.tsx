import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  fetchMatch,
  fetchMatchEvents,
  fetchMatchLineups,
  type EventType,
  type MatchEventWithPlayer,
} from "@/lib/supabase-helpers";
import MatchStatusBadge from "@/components/MatchStatusBadge";
import { format } from "date-fns";
import { ArrowLeft, ArrowRightLeft, CircleDot } from "lucide-react";

const roundLabels: Record<string, string> = {
  playoff: "4th-Place Playoff",
  semi_final: "Semi-Final",
  final: "Cup Final",
};

function EventMarker({ type }: { type: EventType }) {
  switch (type) {
    case "goal":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <CircleDot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Goal
        </span>
      );
    case "yellow_card":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <span
            className="inline-block w-2.5 h-3.5 rounded-[2px] bg-[#FACC15] border border-[#A16207] shrink-0"
            aria-hidden="true"
          />
          Yellow card
        </span>
      );
    case "red_card":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-destructive">
          <span
            className="inline-block w-2.5 h-3.5 rounded-[2px] bg-destructive shrink-0"
            aria-hidden="true"
          />
          Red card
        </span>
      );
    case "substitution":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Substitution
        </span>
      );
  }
}

export default function MatchDetailPage() {
  const { id } = useParams<{ id: string }>();

  const { data: match, isLoading } = useQuery({
    queryKey: ["match", id],
    queryFn: () => fetchMatch(id!),
    enabled: !!id,
    refetchInterval: 5000,
  });

  const { data: events } = useQuery({
    queryKey: ["match-events", id],
    queryFn: () => fetchMatchEvents(id!),
    enabled: !!id,
    refetchInterval: 5000,
  });

  const { data: lineups } = useQuery({
    queryKey: ["match-lineups", id],
    queryFn: () => fetchMatchLineups(id!),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div
        className="flex items-center justify-center h-64"
        role="status"
        aria-label="Loading match centre"
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!match) {
    return (
      <div className="scoreboard-ticket rounded-lg text-center py-14 px-4 max-w-lg mx-auto">
        <h1 className="text-2xl font-bold text-foreground">Match not found</h1>
        <p className="text-sm text-muted-foreground mt-1">
          This fixture may have been removed or rescheduled.
        </p>
        <Link
          to="/matches"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-4 mt-4 rounded-md bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to fixtures
        </Link>
      </div>
    );
  }

  const statusStr = match.status as string;
  const isLive =
    statusStr === "live" || statusStr === "halftime" || statusStr === "paused";
  const isNotStarted = statusStr === "not_started";

  const homeName = match.home_team?.name ?? "Deleted Team";
  const awayName = match.away_team?.name ?? "Deleted Team";

  const competitionLabel =
    match.match_type === "cup"
      ? `Cup${match.round ? ` — ${roundLabels[match.round] ?? match.round}` : ""}${
          match.leg ? ` (Leg ${match.leg})` : ""
        }`
      : "League fixture";

  const homeLineup =
    lineups?.filter((l) => l.team_id === match.home_team_id) ?? [];
  const awayLineup =
    lineups?.filter((l) => l.team_id === match.away_team_id) ?? [];

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {/* ── Wayfinding Back Link ────────────────────────────────────────── */}
      <div>
        <Link
          to={match.match_type === "cup" ? "/cup" : "/matches"}
          className="inline-flex items-center gap-1.5 min-h-[44px] pr-3 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {match.match_type === "cup" ? "Back to cup bracket" : "Back to fixtures"}
        </Link>
      </div>

      {/* ── Match Scoreboard Ticket ─────────────────────────────────────── */}
      <section
        aria-label="Match scoreboard"
        className={`scoreboard-ticket rounded-lg p-5 sm:p-7 ${
          isLive ? "border-destructive/60" : ""
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
            <span className="px-2 py-0.5 rounded bg-secondary text-foreground font-semibold">
              {competitionLabel}
            </span>
            <time dateTime={match.match_date}>
              {format(new Date(match.match_date), "EEEE, d MMMM yyyy, HH:mm")}
            </time>
          </div>
          <MatchStatusBadge status={match.status} />
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 pt-6 pb-2">
          <div className="text-right min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-foreground leading-tight break-words">
              {homeName}
            </h1>
            <p className="text-xs text-muted-foreground mt-1">Home</p>
          </div>

          <div
            className={`px-4 py-2 rounded font-display text-4xl sm:text-5xl font-extrabold tabular-nums tracking-tight min-w-[96px] text-center ${
              isLive
                ? "bg-destructive text-destructive-foreground"
                : "bg-secondary text-foreground"
            }`}
          >
            {isNotStarted
              ? "vs"
              : `${match.home_score ?? 0} – ${match.away_score ?? 0}`}
          </div>

          <div className="text-left min-w-0">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-foreground leading-tight break-words">
              {awayName}
            </h2>
            <p className="text-xs text-muted-foreground mt-1">Away</p>
          </div>
        </div>
      </section>

      {/* ── Match Events Timeline ───────────────────────────────────────── */}
      <section
        aria-labelledby="events-heading"
        className="scoreboard-ticket rounded-lg overflow-hidden"
      >
        <div className="px-4 py-3.5 border-b border-border bg-secondary/50 flex items-center justify-between gap-2">
          <h2 id="events-heading" className="text-xl font-bold text-foreground">
            Match timeline
          </h2>
          <span className="text-xs font-semibold tabular-nums text-muted-foreground">
            {events?.length ?? 0} {(events?.length ?? 0) === 1 ? "event" : "events"}
          </span>
        </div>

        {events && events.length > 0 ? (
          <div className="divide-y divide-border">
            {events.map((event: MatchEventWithPlayer) => {
              const playerTeamId = event.player?.team_id;
              const isAwayEvent =
                playerTeamId && playerTeamId === match.away_team_id;
              const sideName =
                playerTeamId === match.home_team_id
                  ? homeName
                  : playerTeamId === match.away_team_id
                  ? awayName
                  : null;

              return (
                <div
                  key={event.id}
                  className={`px-4 py-3 flex items-center gap-3 ${
                    isAwayEvent ? "flex-row-reverse text-right" : ""
                  }`}
                >
                  <span className="px-2 py-1 rounded bg-secondary font-mono text-xs font-semibold tabular-nums text-foreground shrink-0">
                    {event.minute}&apos;
                  </span>

                  <div className="flex-1 min-w-0">
                    <div
                      className={`flex flex-wrap items-center gap-2 ${
                        isAwayEvent ? "justify-end" : "justify-start"
                      }`}
                    >
                      <EventMarker type={event.event_type} />
                      <span className="text-sm font-semibold text-foreground">
                        {event.player?.name ?? "Unknown player"}
                      </span>
                    </div>

                    {(event.assist_player || sideName) && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {event.assist_player
                          ? `Assist: ${event.assist_player.name}`
                          : ""}
                        {event.assist_player && sideName ? " — " : ""}
                        {sideName ?? ""}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="p-6 text-sm text-center text-muted-foreground">
            {isNotStarted
              ? "Events will appear here once the match kicks off."
              : "No goals, cards, or substitutions recorded for this match."}
          </p>
        )}
      </section>

      {/* ── Starting Lineups & Substitutes ──────────────────────────────── */}
      {(homeLineup.length > 0 || awayLineup.length > 0) && (
        <section
          aria-labelledby="lineups-heading"
          className="space-y-3"
        >
          <h2 id="lineups-heading" className="text-xl font-bold text-foreground">
            Matchday lineups
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { teamName: homeName, list: homeLineup },
              { teamName: awayName, list: awayLineup },
            ].map(({ teamName, list }) => (
              <div
                key={teamName}
                className="scoreboard-ticket rounded-lg overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-border bg-secondary/50">
                  <h3 className="font-display text-lg font-bold text-foreground truncate">
                    {teamName}
                  </h3>
                </div>

                {list.length > 0 ? (
                  <div className="divide-y divide-border/70">
                    {list.map((l) => (
                      <div
                        key={l.id}
                        className="px-4 py-2.5 text-sm flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="tabular-nums text-xs font-semibold text-muted-foreground w-5 text-right shrink-0">
                            {l.player?.jersey_number ?? "–"}
                          </span>
                          <span className="font-medium text-foreground truncate">
                            {l.player?.name ?? "Unknown player"}
                          </span>
                        </div>
                        {!l.is_starter && (
                          <span className="text-xs px-1.5 py-0.5 rounded bg-secondary text-muted-foreground font-medium shrink-0">
                            Sub
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="p-4 text-xs text-muted-foreground">
                    Lineup not submitted
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}