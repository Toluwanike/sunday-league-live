import { useMemo, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  fetchMatches,
  fetchTeams,
  fetchAllEvents,
  fetchActiveCompetition,
  type MatchEventWithPlayer,
} from "@/lib/supabase-helpers";
import MatchCard from "@/components/MatchCard";
import { Trophy, Calendar, ArrowRight } from "lucide-react";

// ── Stadium countdown strip ────────────────────────────────────────────────
function Countdown({ targetDate }: { targetDate: string }) {
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });

  useEffect(() => {
    const tick = () => {
      const diff = new Date(targetDate).getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, mins: 0, secs: 0 });
        return;
      }
      setTimeLeft({
        days: Math.floor(diff / 86400000),
        hours: Math.floor((diff % 86400000) / 3600000),
        mins: Math.floor((diff % 3600000) / 60000),
        secs: Math.floor((diff % 60000) / 1000),
      });
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="grid grid-cols-4 gap-2 mt-4">
      {[
        { label: "Days", value: timeLeft.days },
        { label: "Hours", value: timeLeft.hours },
        { label: "Mins", value: timeLeft.mins },
        { label: "Secs", value: timeLeft.secs },
      ].map(({ label, value }) => (
        <div
          key={label}
          className="bg-secondary rounded-md py-2.5 px-2 text-center"
        >
          <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums leading-none text-foreground">
            {pad(value)}
          </div>
          <div className="text-xs text-muted-foreground mt-1.5">{label}</div>
        </div>
      ))}
    </div>
  );
}

// ── Compact programme ledger cell ──────────────────────────────────────────
function LedgerStat({
  value,
  label,
  sublabel,
}: {
  value: string | number;
  label: string;
  sublabel?: string;
}) {
  return (
    <div className="scoreboard-ticket rounded-lg p-4 flex flex-col justify-between">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-foreground truncate mt-1">
        {value}
      </div>
      {sublabel && (
        <span className="text-xs text-muted-foreground mt-1 truncate">
          {sublabel}
        </span>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { data: competition, isLoading: compLoading } = useQuery({
    queryKey: ["active-competition"],
    queryFn: fetchActiveCompetition,
    refetchInterval: 30000,
  });

  const competitionId = competition?.id;

  const { data: matches, isLoading: matchesLoading } = useQuery({
    queryKey: ["matches", competitionId],
    queryFn: () => fetchMatches(competitionId),
    enabled: !!competitionId,
    refetchInterval: 5000,
  });

  const { data: teams } = useQuery({
    queryKey: ["teams", competitionId],
    queryFn: () => fetchTeams(competitionId),
    enabled: !!competitionId,
  });

  const { data: events } = useQuery({
    queryKey: ["all-events", competitionId],
    queryFn: () => fetchAllEvents(competitionId),
    enabled: !!competitionId,
    refetchInterval: 10000,
  });

  const liveMatches =
    matches?.filter((m) => m.status === "live" || m.status === "paused") ?? [];

  const nextMatch = matches
    ?.filter((m) => m.status === "not_started")
    .sort(
      (a, b) =>
        new Date(a.match_date).getTime() - new Date(b.match_date).getTime()
    )[0];

  const recentMatches =
    matches
      ?.filter((m) => m.status === "finished")
      .sort(
        (a, b) =>
          new Date(b.match_date).getTime() - new Date(a.match_date).getTime()
      )
      .slice(0, 5) ?? [];

  const totalGoals =
    events?.filter((e: MatchEventWithPlayer) => e.event_type === "goal").length ?? 0;

  const matchesPlayed =
    matches?.filter((m) => m.status === "finished").length ?? 0;

  const topScorer = useMemo(() => {
    if (!events) return null;
    const goalMap = new Map<string, { name: string; goals: number }>();
    events
      .filter((e: MatchEventWithPlayer) => e.event_type === "goal" && e.player_id)
      .forEach((e: MatchEventWithPlayer) => {
        const id = e.player_id!;
        const existing = goalMap.get(id) ?? {
          name: e.player?.name ?? "Unknown",
          goals: 0,
        };
        goalMap.set(id, { ...existing, goals: existing.goals + 1 });
      });
    return (
      Array.from(goalMap.values()).sort((a, b) => b.goals - a.goals)[0] ?? null
    );
  }, [events]);

  const topAssist = useMemo(() => {
    if (!events) return null;
    const assistMap = new Map<string, { name: string; assists: number }>();
    events
      .filter(
        (e: MatchEventWithPlayer) =>
          e.event_type === "goal" && e.assist_player_id
      )
      .forEach((e: MatchEventWithPlayer) => {
        const id = e.assist_player_id!;
        const existing = assistMap.get(id) ?? {
          name: e.assist_player?.name ?? "Unknown",
          assists: 0,
        };
        assistMap.set(id, { ...existing, assists: existing.assists + 1 });
      });
    return (
      Array.from(assistMap.values()).sort((a, b) => b.assists - a.assists)[0] ??
      null
    );
  }, [events]);

  const teamForm = useMemo(() => {
    if (!teams || !matches) return [];
    return teams
      .map((team) => {
        const teamMatches = matches
          .filter(
            (m) =>
              m.status === "finished" &&
              (m.match_type === "league" || !m.match_type) &&
              (m.home_team_id === team.id || m.away_team_id === team.id)
          )
          .sort(
            (a, b) =>
              new Date(b.match_date).getTime() -
              new Date(a.match_date).getTime()
          );

        let points = 0;
        teamMatches.forEach((m) => {
          const isHome = m.home_team_id === team.id;
          const scored = (isHome ? m.home_score : m.away_score) ?? 0;
          const conceded = (isHome ? m.away_score : m.home_score) ?? 0;
          if (scored > conceded) points += 3;
          else if (scored === conceded) points += 1;
        });

        const last3 = teamMatches.slice(0, 3).map((m) => {
          const isHome = m.home_team_id === team.id;
          const scored = (isHome ? m.home_score : m.away_score) ?? 0;
          const conceded = (isHome ? m.away_score : m.home_score) ?? 0;
          if (scored > conceded) return "W";
          if (scored < conceded) return "L";
          return "D";
        });

        return { id: team.id, name: team.name, points, last3 };
      })
      .sort((a, b) => b.points - a.points);
  }, [teams, matches]);

  if (compLoading || matchesLoading) {
    return (
      <div
        className="flex items-center justify-center h-64"
        role="status"
        aria-label="Loading matchday data"
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* ── Matchday Masthead ───────────────────────────────────────────── */}
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            {competition?.name ?? "Talksport League"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {competition
              ? `${competition.format} matchday scores, table and player records`
              : "Sunday league matchday scores, table and player records"}
          </p>
        </div>
        {liveMatches.length > 0 && (
          <span className="inline-flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded bg-destructive text-destructive-foreground text-xs font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            {liveMatches.length} {liveMatches.length === 1 ? "match" : "matches"} in play
          </span>
        )}
      </header>

      {/* ── Live Matches (Highest Priority Anchor) ──────────────────────── */}
      {liveMatches.length > 0 && (
        <section aria-labelledby="live-heading" className="space-y-3">
          <h2 id="live-heading" className="text-xl font-bold text-foreground">
            In play now
          </h2>
          <div className="grid gap-3">
            {liveMatches.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        </section>
      )}

      {/* ── Next Fixture Scoreboard Ticket ──────────────────────────────── */}
      {nextMatch && (
        <section
          aria-labelledby="next-match-heading"
          className="scoreboard-ticket rounded-lg p-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="next-match-heading"
              className="text-xl sm:text-2xl font-bold text-foreground"
            >
              {nextMatch.home_team?.name ?? "TBD"} vs{" "}
              {nextMatch.away_team?.name ?? "TBD"}
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Next kickoff{" "}
              {new Date(nextMatch.match_date).toLocaleDateString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
          <Countdown targetDate={nextMatch.match_date} />
        </section>
      )}

      {/* ── Season Ledger Strip ─────────────────────────────────────────── */}
      <section aria-label="Season summary" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <LedgerStat
          value={totalGoals}
          label="Goals scored"
          sublabel={
            matchesPlayed > 0
              ? `${(totalGoals / matchesPlayed).toFixed(1)} per game`
              : "Season total"
          }
        />
        <LedgerStat
          value={matchesPlayed}
          label="Matches played"
          sublabel={`${teams?.length ?? 0} clubs`}
        />
        <LedgerStat
          value={topScorer?.name ?? "—"}
          label="Golden Boot leader"
          sublabel={
            topScorer
              ? `${topScorer.goals} ${topScorer.goals === 1 ? "goal" : "goals"}`
              : "No goals logged"
          }
        />
        <LedgerStat
          value={topAssist?.name ?? "—"}
          label="Most assists"
          sublabel={
            topAssist
              ? `${topAssist.assists} ${topAssist.assists === 1 ? "assist" : "assists"}`
              : "No assists logged"
          }
        />
      </section>

      {/* ── League Table & Recent Form ──────────────────────────────────── */}
      {teamForm.length > 0 && (
        <section aria-labelledby="form-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 id="form-heading" className="text-xl font-bold text-foreground">
              League table &amp; recent form
            </h2>
            <Link
              to="/standings"
              className="inline-flex items-center gap-1 min-h-[44px] px-2 text-sm font-semibold text-primary hover:underline"
            >
              Full standings
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="scoreboard-ticket rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/70 text-muted-foreground">
                  <th className="text-left py-2.5 px-3 font-semibold w-10">
                    Pos
                  </th>
                  <th className="text-left py-2.5 px-3 font-semibold">Club</th>
                  <th className="text-center py-2.5 px-3 font-semibold w-14">
                    Pts
                  </th>
                  <th className="text-right py-2.5 px-3 font-semibold">
                    Last 3
                  </th>
                </tr>
              </thead>
              <tbody>
                {teamForm.map((team, i) => (
                  <tr
                    key={team.id}
                    className="border-b last:border-b-0 border-border hover:bg-secondary/40 transition-colors"
                  >
                    <td className="py-3 px-3 tabular-nums text-muted-foreground font-medium">
                      {i + 1}
                    </td>
                    <td className="py-3 px-3 font-semibold text-foreground">
                      {team.name}
                    </td>
                    <td className="text-center py-3 px-3 tabular-nums font-bold text-foreground">
                      {team.points}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex gap-1 justify-end">
                        {team.last3.length === 0 && (
                          <span className="text-xs text-muted-foreground">
                            —
                          </span>
                        )}
                        {team.last3.map((result, j) => (
                          <span
                            key={j}
                            aria-label={
                              result === "W"
                                ? "Win"
                                : result === "D"
                                ? "Draw"
                                : "Loss"
                            }
                            className={`w-6 h-6 rounded text-xs font-bold flex items-center justify-center ${
                              result === "W"
                                ? "bg-primary text-primary-foreground"
                                : result === "D"
                                ? "bg-secondary text-foreground"
                                : "bg-destructive/15 text-destructive"
                            }`}
                          >
                            {result}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ── Recent Results ──────────────────────────────────────────────── */}
      {recentMatches.length > 0 && (
        <section aria-labelledby="results-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="results-heading"
              className="text-xl font-bold text-foreground"
            >
              Recent results
            </h2>
            <Link
              to="/matches"
              className="inline-flex items-center gap-1 min-h-[44px] px-2 text-sm font-semibold text-primary hover:underline"
            >
              All fixtures
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid gap-3">
            {recentMatches.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        </section>
      )}

      {/* ── Empty State ─────────────────────────────────────────────────── */}
      {!matches?.length && (
        <div className="scoreboard-ticket rounded-lg text-center py-14 px-4">
          <Trophy
            className="h-10 w-10 mx-auto text-muted-foreground mb-3"
            aria-hidden="true"
          />
          <h2 className="text-xl font-bold text-foreground">
            No fixtures scheduled yet
          </h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
            Sign in to the Admin Panel to add clubs and schedule the opening round of matches.
          </p>
        </div>
      )}
    </div>
  );
}