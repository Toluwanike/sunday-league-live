import { useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  fetchCompetition,
  fetchMatches,
  fetchTeams,
  fetchAllEvents,
  type MatchEventWithPlayer,
} from "@/lib/supabase-helpers";
import MatchCard from "@/components/MatchCard";
import { Trophy, Shield, Star, ArrowLeft, ArrowRight } from "lucide-react";

type StandingRow = {
  teamId: string;
  teamName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
};

export default function HistoryDetailPage() {
  const { id } = useParams<{ id: string }>();

  const { data: competition, isLoading: compLoading } = useQuery({
    queryKey: ["competition", id],
    queryFn: () => fetchCompetition(id!),
    enabled: !!id,
  });

  const { data: matches } = useQuery({
    queryKey: ["matches", id],
    queryFn: () => fetchMatches(id),
    enabled: !!id,
  });

  const { data: teams } = useQuery({
    queryKey: ["teams", id],
    queryFn: () => fetchTeams(id),
    enabled: !!id,
  });

  const { data: events } = useQuery({
    queryKey: ["all-events", id],
    queryFn: () => fetchAllEvents(id),
    enabled: !!id,
  });

  // ── Final League Standings ────────────────────────────────────────────
  const standings = useMemo(() => {
    if (!teams || !matches) return [];

    const map = new Map<string, StandingRow>();
    teams.forEach((t) =>
      map.set(t.id, {
        teamId: t.id,
        teamName: t.name,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        gd: 0,
        points: 0,
      })
    );

    matches
      .filter((m) => m.status === "finished")
      .filter((m) => m.match_type === "league" || !m.match_type)
      .forEach((m) => {
        if (!m.home_team_id || !m.away_team_id) return;
        const home = map.get(m.home_team_id);
        const away = map.get(m.away_team_id);
        if (!home || !away) return;

        const homeGoals = m.home_score ?? 0;
        const awayGoals = m.away_score ?? 0;

        home.played += 1;
        away.played += 1;
        home.gf += homeGoals;
        home.ga += awayGoals;
        away.gf += awayGoals;
        away.ga += homeGoals;

        if (homeGoals > awayGoals) {
          home.won += 1;
          home.points += 3;
          away.lost += 1;
        } else if (homeGoals < awayGoals) {
          away.won += 1;
          away.points += 3;
          home.lost += 1;
        } else {
          home.drawn += 1;
          away.drawn += 1;
          home.points += 1;
          away.points += 1;
        }

        home.gd = home.gf - home.ga;
        away.gd = away.gf - away.ga;
      });

    return Array.from(map.values()).sort(
      (a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf
    );
  }, [matches, teams]);

  // ── Golden Boot Leader ────────────────────────────────────────────────
  const topScorer = useMemo(() => {
    if (!events) return null;
    const map = new Map<string, { name: string; goals: number }>();
    events
      .filter((e: MatchEventWithPlayer) => e.event_type === "goal" && e.player_id)
      .forEach((e: MatchEventWithPlayer) => {
        const pid = e.player_id!;
        const existing = map.get(pid) ?? {
          name: e.player?.name ?? "Unknown",
          goals: 0,
        };
        map.set(pid, { ...existing, goals: existing.goals + 1 });
      });
    return Array.from(map.values()).sort((a, b) => b.goals - a.goals)[0] ?? null;
  }, [events]);

  // ── Top Assist Provider ───────────────────────────────────────────────
  const topAssist = useMemo(() => {
    if (!events) return null;
    const map = new Map<string, { name: string; assists: number }>();
    events
      .filter(
        (e: MatchEventWithPlayer) =>
          e.event_type === "goal" && e.assist_player_id
      )
      .forEach((e: MatchEventWithPlayer) => {
        const aid = e.assist_player_id!;
        const existing = map.get(aid) ?? {
          name: e.assist_player?.name ?? "Unknown",
          assists: 0,
        };
        map.set(aid, { ...existing, assists: existing.assists + 1 });
      });
    return (
      Array.from(map.values()).sort((a, b) => b.assists - a.assists)[0] ?? null
    );
  }, [events]);

  // ── Cup & League Match Groups ─────────────────────────────────────────
  const cupFinal = matches?.find(
    (m) => m.match_type === "cup" && m.round === "final"
  );

  const semiFinals = matches
    ?.filter((m) => m.match_type === "cup" && m.round === "semi_final")
    .sort((a, b) => (a.leg ?? 1) - (b.leg ?? 1));

  const finishedLeagueMatches = matches
    ?.filter(
      (m) =>
        m.status === "finished" &&
        (m.match_type === "league" || !m.match_type)
    )
    .sort(
      (a, b) =>
        new Date(b.match_date).getTime() - new Date(a.match_date).getTime()
    );

  if (compLoading) {
    return (
      <div
        className="flex items-center justify-center h-64"
        role="status"
        aria-label="Loading season archive"
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!competition) {
    return (
      <div className="scoreboard-ticket rounded-lg text-center py-14 px-4">
        <p className="font-semibold text-foreground">Season not found</p>
        <Link
          to="/history"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 mt-2 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to past seasons
        </Link>
      </div>
    );
  }

  const leagueChampionName =
    competition.league_winner?.name ??
    (standings.length > 0 && standings[0].played > 0
      ? standings[0].teamName
      : "Not recorded");

  const cupChampionName = (() => {
    if (competition.cup_winner?.name) return competition.cup_winner.name;
    if (cupFinal && cupFinal.status === "finished") {
      const h = cupFinal.home_score ?? 0;
      const a = cupFinal.away_score ?? 0;
      if (h > a) return cupFinal.home_team?.name ?? "Not recorded";
      if (a > h) return cupFinal.away_team?.name ?? "Not recorded";
    }
    return "Not recorded";
  })();

  const totalMatchesPlayed =
    matches?.filter((m) => m.status === "finished").length ?? 0;
  const totalGoalsScored =
    events?.filter((e: MatchEventWithPlayer) => e.event_type === "goal")
      .length ?? 0;

  return (
    <div className="space-y-8">
      {/* ── Back Link & Season Masthead ─────────────────────────────────── */}
      <div className="space-y-3">
        <Link
          to="/history"
          className="inline-flex items-center gap-1.5 min-h-[44px] pr-3 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All seasons
        </Link>

        <header className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              {competition.name}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {competition.format} edition archive
            </p>
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded ${
              competition.status === "active"
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-muted-foreground"
            }`}
          >
            {competition.status === "active" ? "Current season" : "Completed"}
          </span>
        </header>
      </div>

      {/* ── Season Honours (Completed Editions) ─────────────────────────── */}
      {competition.status === "completed" && (
        <section aria-label="Season champions" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="scoreboard-ticket rounded-lg p-4 border-primary/40 bg-primary/5 flex items-center gap-3.5">
            <span className="w-10 h-10 rounded-md bg-primary text-primary-foreground flex items-center justify-center shrink-0">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">
                League champions
              </p>
              <p className="font-display text-2xl font-bold text-foreground truncate">
                {leagueChampionName}
              </p>
            </div>
          </div>

          <div className="scoreboard-ticket rounded-lg p-4 border-primary/40 bg-primary/5 flex items-center gap-3.5">
            <span className="w-10 h-10 rounded-md bg-primary text-primary-foreground flex items-center justify-center shrink-0">
              <Star className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">
                Cup champions
              </p>
              <p className="font-display text-2xl font-bold text-foreground truncate">
                {cupChampionName}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ── Season Ledger Strip ─────────────────────────────────────────── */}
      <section aria-label="Season totals" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="scoreboard-ticket rounded-lg p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Matches played
          </p>
          <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-foreground mt-1">
            {totalMatchesPlayed}
          </p>
        </div>

        <div className="scoreboard-ticket rounded-lg p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Goals scored
          </p>
          <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-foreground mt-1">
            {totalGoalsScored}
          </p>
        </div>

        <div className="scoreboard-ticket rounded-lg p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Golden Boot
          </p>
          <p className="font-display text-2xl font-bold text-foreground truncate mt-1">
            {topScorer?.name ?? "—"}
          </p>
          {topScorer && (
            <p className="text-xs text-muted-foreground tabular-nums mt-0.5">
              {topScorer.goals} {topScorer.goals === 1 ? "goal" : "goals"}
            </p>
          )}
        </div>

        <div className="scoreboard-ticket rounded-lg p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Top playmaker
          </p>
          <p className="font-display text-2xl font-bold text-foreground truncate mt-1">
            {topAssist?.name ?? "—"}
          </p>
          {topAssist && (
            <p className="text-xs text-muted-foreground tabular-nums mt-0.5">
              {topAssist.assists}{" "}
              {topAssist.assists === 1 ? "assist" : "assists"}
            </p>
          )}
        </div>
      </section>

      {/* ── Final League Standings ──────────────────────────────────────── */}
      {standings.length > 0 && (
        <section aria-labelledby="archive-standings-heading" className="space-y-3">
          <h2
            id="archive-standings-heading"
            className="text-xl font-bold text-foreground"
          >
            Final league table
          </h2>

          <div className="scoreboard-ticket rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-secondary/70 text-muted-foreground">
                    <th className="text-left py-2.5 px-3 font-semibold w-12">
                      Pos
                    </th>
                    <th className="text-left py-2.5 px-3 font-semibold min-w-[140px]">
                      Club
                    </th>
                    <th className="text-center py-2.5 px-2.5 font-semibold">P</th>
                    <th className="text-center py-2.5 px-2.5 font-semibold">W</th>
                    <th className="text-center py-2.5 px-2.5 font-semibold">D</th>
                    <th className="text-center py-2.5 px-2.5 font-semibold">L</th>
                    <th className="text-center py-2.5 px-2.5 font-semibold">
                      GD
                    </th>
                    <th className="text-center py-2.5 px-3 font-bold text-foreground">
                      Pts
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {standings.map((row, i) => (
                    <tr
                      key={row.teamId}
                      className={`border-b last:border-b-0 border-border ${
                        i === 0 ? "bg-primary/5" : "hover:bg-secondary/40"
                      }`}
                    >
                      <td className="py-3 px-3 tabular-nums font-semibold">
                        {i === 0 ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-primary text-primary-foreground text-xs font-bold">
                            1
                          </span>
                        ) : (
                          <span className="text-muted-foreground">{i + 1}</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-semibold text-foreground">
                        {row.teamName}
                      </td>
                      <td className="text-center py-3 px-2.5 tabular-nums text-foreground">
                        {row.played}
                      </td>
                      <td className="text-center py-3 px-2.5 tabular-nums text-foreground">
                        {row.won}
                      </td>
                      <td className="text-center py-3 px-2.5 tabular-nums text-muted-foreground">
                        {row.drawn}
                      </td>
                      <td className="text-center py-3 px-2.5 tabular-nums text-muted-foreground">
                        {row.lost}
                      </td>
                      <td className="text-center py-3 px-2.5 tabular-nums font-medium text-foreground">
                        {row.gd > 0 ? `+${row.gd}` : row.gd}
                      </td>
                      <td className="text-center py-3 px-3 tabular-nums font-bold text-primary">
                        {row.points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* ── Cup Final Result ────────────────────────────────────────────── */}
      {cupFinal && (
        <section aria-labelledby="archive-final-heading" className="space-y-3">
          <h2
            id="archive-final-heading"
            className="text-xl font-bold text-foreground"
          >
            Cup Final
          </h2>
          <Link
            to={`/match/${cupFinal.id}`}
            className="block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <article className="scoreboard-ticket rounded-lg p-5 border-primary/40 hover:border-foreground/30 transition-colors">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <p className="font-bold text-base sm:text-lg text-right text-foreground truncate">
                  {cupFinal.home_team?.name ?? "Deleted Team"}
                </p>
                <div className="px-3.5 py-1.5 rounded bg-secondary font-display text-3xl font-extrabold tabular-nums text-foreground text-center">
                  {cupFinal.home_score ?? 0} – {cupFinal.away_score ?? 0}
                </div>
                <p className="font-bold text-base sm:text-lg text-left text-foreground truncate">
                  {cupFinal.away_team?.name ?? "Deleted Team"}
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {cupFinal.status === "finished" ? "Full-time" : "Scheduled"}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                  Match timeline
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </article>
          </Link>
        </section>
      )}

      {/* ── Semi-Final Results ──────────────────────────────────────────── */}
      {semiFinals && semiFinals.length > 0 && (
        <section aria-labelledby="archive-semis-heading" className="space-y-3">
          <h2
            id="archive-semis-heading"
            className="text-xl font-bold text-foreground"
          >
            Cup Semi-Finals
          </h2>
          <div className="grid gap-3">
            {semiFinals.map((m, i) => (
              <div key={m.id}>
                <p className="text-xs font-semibold text-muted-foreground mb-1 px-0.5">
                  Semi-Final{m.leg ? ` — Leg ${m.leg}` : ` ${i + 1}`}
                </p>
                <MatchCard match={m} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Completed League Results ────────────────────────────────────── */}
      {finishedLeagueMatches && finishedLeagueMatches.length > 0 && (
        <section aria-labelledby="archive-league-heading" className="space-y-3">
          <h2
            id="archive-league-heading"
            className="text-xl font-bold text-foreground"
          >
            League results
          </h2>
          <div className="grid gap-3">
            {finishedLeagueMatches.map((m, i) => (
              <div key={m.id}>
                <p className="text-xs font-semibold text-muted-foreground mb-1 px-0.5">
                  Match {finishedLeagueMatches.length - i}
                </p>
                <MatchCard match={m} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Empty Season State ──────────────────────────────────────────── */}
      {standings.length === 0 && !cupFinal && !finishedLeagueMatches?.length && (
        <div className="scoreboard-ticket rounded-lg text-center py-12 px-4">
          <Trophy
            className="h-9 w-9 mx-auto text-muted-foreground mb-2"
            aria-hidden="true"
          />
          <p className="font-semibold text-foreground">No results recorded</p>
          <p className="text-sm text-muted-foreground mt-1">
            Matches played during this edition will appear here.
          </p>
        </div>
      )}
    </div>
  );
}