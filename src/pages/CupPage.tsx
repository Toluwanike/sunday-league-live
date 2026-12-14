import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  fetchMatches,
  fetchTeams,
  fetchActiveCompetition,
  type MatchWithTeams,
} from "@/lib/supabase-helpers";
import MatchStatusBadge from "@/components/MatchStatusBadge";
import { Trophy, ArrowRight, ShieldCheck } from "lucide-react";

type StandingRow = {
  teamId: string;
  teamName: string;
  points: number;
  gd: number;
  gf: number;
};

type SemiFinalTie = {
  index: number;
  leg1: MatchWithTeams;
  leg2: MatchWithTeams | null;
  isTwoLegged: boolean;
  team1Id: string | null;
  team2Id: string | null;
  team1Name: string;
  team2Name: string;
  team1Agg: number;
  team2Agg: number;
  hasAnyScore: boolean;
  isComplete: boolean;
  isLive: boolean;
  isDrawnAtFT: boolean;
  winnerId: string | null;
  winnerName: string | null;
};

export default function CupPage() {
  const { data: competition, isLoading: compLoading } = useQuery({
    queryKey: ["active-competition"],
    queryFn: fetchActiveCompetition,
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

  // ── League table calculation to display Top 4 Cup Qualifiers ─────────
  const standings = useMemo(() => {
    if (!teams || !matches) return [];

    const map = new Map<string, StandingRow>();
    teams.forEach((t) =>
      map.set(t.id, {
        teamId: t.id,
        teamName: t.name,
        points: 0,
        gd: 0,
        gf: 0,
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

        home.gf += homeGoals;
        home.gd += homeGoals - awayGoals;
        away.gf += awayGoals;
        away.gd += awayGoals - homeGoals;

        if (homeGoals > awayGoals) {
          home.points += 3;
        } else if (homeGoals < awayGoals) {
          away.points += 3;
        } else {
          home.points += 1;
          away.points += 1;
        }
      });

    return Array.from(map.values()).sort(
      (a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf
    );
  }, [matches, teams]);

  const top4 = standings.slice(0, 4);

  // ── Cup rounds & adaptive 1-leg or 2-leg Semi-Final ties ─────────────
  const { playoffs, semiFinalTies, finalMatch, championName, anyTwoLegged } =
    useMemo(() => {
      const cupList = (matches ?? []).filter((m) => m.match_type === "cup");

      const playoffs = cupList.filter((m) => m.round === "playoff");
      const finals = cupList.filter((m) => m.round === "final");
      const finalMatch = finals[0] ?? null;

      const semiFinals = cupList
        .filter((m) => m.round === "semi_final")
        .sort((a, b) => (a.leg ?? 1) - (b.leg ?? 1));

      const leg1Matches = semiFinals.filter((m) => (m.leg ?? 1) === 1);
      const leg2Matches = semiFinals.filter((m) => m.leg === 2);

      const semiFinalTies: SemiFinalTie[] = leg1Matches.map((l1, idx) => {
        const l2 =
          leg2Matches.find(
            (m) =>
              (m.home_team_id === l1.away_team_id &&
                m.away_team_id === l1.home_team_id) ||
              (m.home_team_id === l1.home_team_id &&
                m.away_team_id === l1.away_team_id)
          ) ?? null;

        const isTwoLegged = l2 !== null;
        const team1Id = l1.home_team_id;
        const team2Id = l1.away_team_id;
        const team1Name = l1.home_team?.name ?? "TBD";
        const team2Name = l1.away_team?.name ?? "TBD";

        const l1Started = l1.status !== "not_started";
        const l2Started = l2 ? l2.status !== "not_started" : false;

        // Leg 2 swaps home/away unless admin kept the same order
        const l2Swapped = l2 ? l2.home_team_id === team2Id : true;
        const team1Leg2Goals = l2
          ? (l2Swapped ? l2.away_score : l2.home_score) ?? 0
          : 0;
        const team2Leg2Goals = l2
          ? (l2Swapped ? l2.home_score : l2.away_score) ?? 0
          : 0;

        const team1Agg = (l1.home_score ?? 0) + team1Leg2Goals;
        const team2Agg = (l1.away_score ?? 0) + team2Leg2Goals;

        const isComplete =
          l1.status === "finished" && (l2 ? l2.status === "finished" : true);

        const isLive =
          l1.status === "live" ||
          l1.status === "paused" ||
          l2?.status === "live" ||
          l2?.status === "paused";

        const isDrawnAtFT = isComplete && team1Agg === team2Agg;

        let winnerId: string | null = null;
        let winnerName: string | null = null;
        if (isComplete && team1Agg !== team2Agg) {
          winnerId = team1Agg > team2Agg ? team1Id : team2Id;
          winnerName = team1Agg > team2Agg ? team1Name : team2Name;
        }

        return {
          index: idx + 1,
          leg1: l1,
          leg2: l2,
          isTwoLegged,
          team1Id,
          team2Id,
          team1Name,
          team2Name,
          team1Agg,
          team2Agg,
          hasAnyScore: l1Started || l2Started,
          isComplete,
          isLive,
          isDrawnAtFT,
          winnerId,
          winnerName,
        };
      });

      let championName: string | null = competition?.cup_winner?.name ?? null;
      if (!championName && finalMatch && finalMatch.status === "finished") {
        const h = finalMatch.home_score ?? 0;
        const a = finalMatch.away_score ?? 0;
        if (h > a) championName = finalMatch.home_team?.name ?? null;
        else if (a > h) championName = finalMatch.away_team?.name ?? null;
      }

      const anyTwoLegged = semiFinalTies.some((t) => t.isTwoLegged);

      return { playoffs, semiFinalTies, finalMatch, championName, anyTwoLegged };
    }, [matches, competition]);

  const formatLegScore = (m: MatchWithTeams) => {
    if (m.status === "not_started") return "Scheduled";
    return `${m.home_score ?? 0} – ${m.away_score ?? 0}`;
  };

  if (compLoading || matchesLoading) {
    return (
      <div
        className="flex items-center justify-center h-64"
        role="status"
        aria-label="Loading cup bracket"
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  const hasKnockoutMatches =
    playoffs.length > 0 || semiFinalTies.length > 0 || finalMatch !== null;

  return (
    <div className="space-y-8">
      {/* ── Masthead ────────────────────────────────────────────────────── */}
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Cup Knockout Bracket
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {competition
              ? `${competition.name} (${competition.format}) — ${
                  anyTwoLegged
                    ? "Two-legged semi-finals into the Cup Final"
                    : "Knockout semi-finals into the Cup Final"
                }`
              : "Knockout semi-finals into the Cup Final"}
          </p>
        </div>
      </header>

      {/* ── Top 4 League Seeds Strip ────────────────────────────────────── */}
      {top4.length > 0 && (
        <section aria-labelledby="qualifiers-heading" className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2
              id="qualifiers-heading"
              className="text-xl font-bold text-foreground"
            >
              League phase qualifiers
            </h2>
            <span className="text-xs text-muted-foreground">
              Top 4 advance from the league table
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {top4.map((t, i) => (
              <div
                key={t.teamId}
                className="scoreboard-ticket rounded-lg p-3.5 flex items-center gap-3"
              >
                <span className="w-8 h-8 rounded bg-secondary text-foreground font-display text-lg font-bold tabular-nums flex items-center justify-center shrink-0">
                  #{i + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-foreground truncate">
                    {t.teamName}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {t.points} pts (GD {t.gd >= 0 ? `+${t.gd}` : t.gd})
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Qualification Playoff (if scheduled) ────────────────────────── */}
      {playoffs.length > 0 && (
        <section aria-labelledby="playoff-heading" className="space-y-3">
          <h2 id="playoff-heading" className="text-xl font-bold text-foreground">
            4th-place qualification playoff
          </h2>
          <div className="grid gap-3">
            {playoffs.map((m) => {
              const homeName = m.home_team?.name ?? "TBD";
              const awayName = m.away_team?.name ?? "TBD";
              const h = m.home_score ?? 0;
              const a = m.away_score ?? 0;
              const finished = m.status === "finished";

              return (
                <Link
                  key={m.id}
                  to={`/match/${m.id}`}
                  className="block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <article className="scoreboard-ticket rounded-lg p-4 hover:border-foreground/30 transition-colors">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-semibold text-muted-foreground">
                        Single decider for 4th seed
                      </span>
                      <MatchStatusBadge status={m.status} />
                    </div>

                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                      <p
                        className={`text-right text-sm sm:text-base font-semibold truncate ${
                          finished && h > a ? "text-primary" : "text-foreground"
                        }`}
                      >
                        {homeName}
                      </p>

                      <div className="px-3 py-1 rounded bg-secondary font-display text-2xl font-bold tabular-nums text-foreground min-w-[76px] text-center">
                        {m.status === "not_started" ? "vs" : `${h} – ${a}`}
                      </div>

                      <p
                        className={`text-left text-sm sm:text-base font-semibold truncate ${
                          finished && a > h ? "text-primary" : "text-foreground"
                        }`}
                      >
                        {awayName}
                      </p>
                    </div>

                    {finished && (
                      <p className="text-xs font-semibold text-primary text-center mt-3 pt-2.5 border-t border-border">
                        {h > a
                          ? `${homeName} advances to the Semi-Finals`
                          : a > h
                          ? `${awayName} advances to the Semi-Finals`
                          : "Level at full-time — decided on penalties"}
                      </p>
                    )}
                  </article>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Road to the Final: Connected Knockout Tree ──────────────────── */}
      {hasKnockoutMatches && (
        <section aria-labelledby="bracket-heading" className="space-y-4">
          <h2 id="bracket-heading" className="text-xl font-bold text-foreground">
            Road to the Final
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_44px_1fr_44px_0.85fr] items-stretch">
            {/* ── STAGE 1: SEMI-FINAL TIES (1-Leg or 2-Leg Adaptive) ──── */}
            <div className="flex flex-col justify-between gap-4">
              {semiFinalTies.length > 0 ? (
                semiFinalTies.map((tie) => {
                  const t1Adv = tie.isComplete && tie.winnerId === tie.team1Id;
                  const t2Adv = tie.isComplete && tie.winnerId === tie.team2Id;

                  const badgeText = tie.isTwoLegged
                    ? tie.hasAnyScore
                      ? `Aggregate ${tie.team1Agg} – ${tie.team2Agg}`
                      : "Two legs"
                    : tie.isComplete
                    ? "Full-time"
                    : tie.isLive
                    ? "In play"
                    : "Single leg";

                  return (
                    <article
                      key={tie.leg1.id}
                      className={`scoreboard-ticket rounded-lg p-4 flex flex-col justify-between gap-3 ${
                        tie.isLive ? "border-destructive/60" : ""
                      }`}
                    >
                      {/* Tie Header & Status / Aggregate Badge */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-muted-foreground">
                          Semi-Final {tie.index}
                        </span>
                        <span
                          className={`text-xs font-semibold tabular-nums px-2 py-0.5 rounded ${
                            tie.isComplete && tie.winnerId
                              ? "bg-primary/10 text-primary"
                              : tie.isLive
                              ? "bg-destructive text-destructive-foreground"
                              : "bg-secondary text-foreground"
                          }`}
                        >
                          {badgeText}
                        </span>
                      </div>

                      {/* Club Matchup & Scoreboard */}
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1">
                        <div className="min-w-0">
                          <p
                            className={`text-sm sm:text-base font-bold truncate ${
                              t1Adv ? "text-primary" : "text-foreground"
                            }`}
                          >
                            {tie.team1Name}
                          </p>
                          {t1Adv && (
                            <span className="text-[11px] font-semibold text-primary">
                              Finalist
                            </span>
                          )}
                        </div>

                        <div
                          className={`px-2.5 py-1 rounded font-display text-2xl font-bold tabular-nums text-center ${
                            tie.isLive
                              ? "bg-destructive text-destructive-foreground"
                              : "bg-secondary text-foreground"
                          }`}
                        >
                          {tie.hasAnyScore
                            ? `${tie.team1Agg} – ${tie.team2Agg}`
                            : "vs"}
                        </div>

                        <div className="min-w-0 text-right">
                          <p
                            className={`text-sm sm:text-base font-bold truncate ${
                              t2Adv ? "text-primary" : "text-foreground"
                            }`}
                          >
                            {tie.team2Name}
                          </p>
                          {t2Adv && (
                            <span className="text-[11px] font-semibold text-primary">
                              Finalist
                            </span>
                          )}
                        </div>
                      </div>

                      {tie.isDrawnAtFT && (
                        <p className="text-xs font-medium text-muted-foreground text-center">
                          Level at full-time — decided on penalties
                        </p>
                      )}

                      {/* Match Link(s): Two Leg Buttons if 2-Legged, Single Match Link if 1-Legged */}
                      {tie.isTwoLegged && tie.leg2 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-border">
                          <Link
                            to={`/match/${tie.leg1.id}`}
                            className="min-h-[44px] px-3 py-2 rounded bg-secondary/70 hover:bg-secondary flex items-center justify-between gap-2 text-xs transition-colors"
                          >
                            <span className="font-semibold text-muted-foreground">
                              Leg 1
                            </span>
                            <span className="font-bold tabular-nums text-foreground">
                              {formatLegScore(tie.leg1)}
                            </span>
                          </Link>

                          <Link
                            to={`/match/${tie.leg2.id}`}
                            className="min-h-[44px] px-3 py-2 rounded bg-secondary/70 hover:bg-secondary flex items-center justify-between gap-2 text-xs transition-colors"
                          >
                            <span className="font-semibold text-muted-foreground">
                              Leg 2
                            </span>
                            <span className="font-bold tabular-nums text-foreground">
                              {formatLegScore(tie.leg2)}
                            </span>
                          </Link>
                        </div>
                      ) : (
                        <Link
                          to={`/match/${tie.leg1.id}`}
                          className="min-h-[44px] px-3 py-2 rounded bg-secondary/70 hover:bg-secondary flex items-center justify-between gap-2 text-xs font-semibold text-foreground transition-colors border-t border-border"
                        >
                          <span>Match centre &amp; timeline</span>
                          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                        </Link>
                      )}
                    </article>
                  );
                })
              ) : (
                <div className="scoreboard-ticket rounded-lg p-5 flex flex-col justify-center text-center min-h-[160px]">
                  <p className="font-semibold text-sm text-foreground">
                    Semi-Final Draw Pending
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Seeds #1 vs #4 and #2 vs #3 will appear here once scheduled.
                  </p>
                </div>
              )}
            </div>

            {/* ── CONNECTOR 1: SEMI-FINALS → FINAL ────────────────────── */}
            <div
              className="hidden lg:flex flex-col justify-center"
              aria-hidden="true"
            >
              <div className="h-1/2 flex flex-col">
                <div className="flex-1" />
                <div
                  className={`flex-1 border-t-2 border-r-2 rounded-tr-md ${
                    semiFinalTies[0]?.winnerId
                      ? "border-primary"
                      : "border-border"
                  }`}
                />
              </div>
              <div className="h-1/2 flex flex-col">
                <div
                  className={`flex-1 border-b-2 border-r-2 rounded-br-md ${
                    semiFinalTies[1]?.winnerId
                      ? "border-primary"
                      : "border-border"
                  }`}
                />
                <div className="flex-1" />
              </div>
            </div>

            <div
              className="flex lg:hidden justify-center py-1"
              aria-hidden="true"
            >
              <div
                className={`w-0.5 h-6 ${
                  semiFinalTies.some((t) => t.winnerId)
                    ? "bg-primary"
                    : "bg-border"
                }`}
              />
            </div>

            {/* ── STAGE 2: CUP FINAL ──────────────────────────────────── */}
            <div className="flex flex-col justify-center">
              {finalMatch ? (
                <Link
                  to={`/match/${finalMatch.id}`}
                  className="block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <article
                    className={`scoreboard-ticket rounded-lg p-5 transition-colors hover:border-foreground/30 ${
                      finalMatch.status === "live"
                        ? "border-destructive/60"
                        : "border-primary/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className="text-xs font-bold text-primary">
                        Cup Final
                      </span>
                      <MatchStatusBadge status={finalMatch.status} />
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-bold text-base text-foreground truncate">
                          {finalMatch.home_team?.name ?? "Semi-Final 1 Winner"}
                        </span>
                        <span className="font-display text-3xl font-extrabold tabular-nums text-foreground">
                          {finalMatch.status === "not_started"
                            ? "–"
                            : finalMatch.home_score ?? 0}
                        </span>
                      </div>

                      <div className="border-t border-border" />

                      <div className="flex items-center justify-between gap-3">
                        <span className="font-bold text-base text-foreground truncate">
                          {finalMatch.away_team?.name ?? "Semi-Final 2 Winner"}
                        </span>
                        <span className="font-display text-3xl font-extrabold tabular-nums text-foreground">
                          {finalMatch.status === "not_started"
                            ? "–"
                            : finalMatch.away_score ?? 0}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                      <span>Match centre &amp; timeline</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                  </article>
                </Link>
              ) : (
                <div className="scoreboard-ticket rounded-lg p-5 text-center">
                  <p className="text-xs font-bold text-primary mb-1">
                    Cup Final
                  </p>
                  <p className="font-display text-xl font-bold text-foreground">
                    {semiFinalTies[0]?.winnerName ?? "Semi-Final 1 Winner"}
                  </p>
                  <p className="text-xs text-muted-foreground my-1">vs</p>
                  <p className="font-display text-xl font-bold text-foreground">
                    {semiFinalTies[1]?.winnerName ?? "Semi-Final 2 Winner"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-3 pt-2.5 border-t border-border">
                    Championship decider
                  </p>
                </div>
              )}
            </div>

            {/* ── CONNECTOR 2: FINAL → CHAMPION PLAQUE ────────────────── */}
            <div
              className="hidden lg:flex items-center"
              aria-hidden="true"
            >
              <div
                className={`w-full border-t-2 ${
                  championName ? "border-primary" : "border-border"
                }`}
              />
            </div>

            <div
              className="flex lg:hidden justify-center py-1"
              aria-hidden="true"
            >
              <div
                className={`w-0.5 h-6 ${
                  championName ? "bg-primary" : "bg-border"
                }`}
              />
            </div>

            {/* ── STAGE 3: CUP CHAMPION CREST PLAQUE ──────────────────── */}
            <div className="flex flex-col justify-center">
              <div
                className={`scoreboard-ticket rounded-lg p-5 text-center flex flex-col items-center justify-center ${
                  championName ? "border-primary bg-primary/5" : ""
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-full flex items-center justify-center mb-3 ${
                    championName
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {championName ? (
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Trophy className="h-5 w-5" aria-hidden="true" />
                  )}
                </div>

                <p className="text-xs font-semibold text-muted-foreground">
                  Cup Champions
                </p>

                <p className="font-display text-2xl font-extrabold text-foreground mt-1">
                  {championName ?? "To be crowned"}
                </p>

                <p className="text-xs text-muted-foreground mt-1">
                  {competition?.name ?? "Talksport Cup"}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── Empty State ─────────────────────────────────────────────────── */}
      {!hasKnockoutMatches && (
        <div className="scoreboard-ticket rounded-lg text-center py-14 px-4">
          <Trophy
            className="h-10 w-10 mx-auto text-muted-foreground mb-3"
            aria-hidden="true"
          />
          <h2 className="text-xl font-bold text-foreground">
            Knockout bracket not drawn yet
          </h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
            Once the league phase concludes, the top 4 clubs advance to the cup semi-finals.
          </p>
        </div>
      )}
    </div>
  );
}