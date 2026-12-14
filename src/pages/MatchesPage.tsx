import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  fetchMatches,
  fetchActiveCompetition,
  type MatchWithTeams,
} from "@/lib/supabase-helpers";
import MatchCard from "@/components/MatchCard";
import { Calendar } from "lucide-react";

type FilterTab = "all" | "live" | "league" | "cup";

function SectionHeader({
  title,
  count,
}: {
  title: string;
  count: number;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2 mb-3">
      <h2 className="text-xl font-bold text-foreground">{title}</h2>
      <span className="text-xs font-semibold tabular-nums bg-secondary text-muted-foreground rounded px-2 py-0.5">
        {count} {count === 1 ? "match" : "matches"}
      </span>
    </div>
  );
}

function MatchLabel({ label }: { label: string }) {
  return (
    <p className="text-xs font-semibold text-muted-foreground mb-1 px-0.5">
      {label}
    </p>
  );
}

export default function MatchesPage() {
  const [activeTab, setActiveTab] = useState<FilterTab>("all");

  const { data: competition } = useQuery({
    queryKey: ["active-competition"],
    queryFn: fetchActiveCompetition,
  });

  const competitionId = competition?.id;

  const { data: matches, isLoading } = useQuery({
    queryKey: ["matches", competitionId],
    queryFn: () => fetchMatches(competitionId),
    enabled: !!competitionId,
    refetchInterval: 5000,
  });

  const { liveMatches, leagueMatches, semiFinals, finals, playoffs } =
    useMemo(() => {
      if (!matches) {
        return {
          liveMatches: [],
          leagueMatches: [],
          semiFinals: [],
          finals: [],
          playoffs: [],
        };
      }

      const isCurrentlyLive = (m: MatchWithTeams) => {
        const s = m.status as string;
        return s === "live" || s === "paused" || s === "halftime";
      };

      const liveMatches = matches.filter(isCurrentlyLive);

      const leagueMatches = matches
        .filter((m) => m.match_type === "league" || !m.match_type)
        .filter((m) => !isCurrentlyLive(m))
        .sort(
          (a, b) =>
            new Date(a.match_date).getTime() - new Date(b.match_date).getTime()
        );

      const semiFinals = matches
        .filter((m) => m.match_type === "cup" && m.round === "semi_final")
        .filter((m) => !isCurrentlyLive(m))
        .sort((a, b) => (a.leg ?? 1) - (b.leg ?? 1));

      const finals = matches
        .filter((m) => m.match_type === "cup" && m.round === "final")
        .filter((m) => !isCurrentlyLive(m));

      const playoffs = matches
        .filter((m) => m.match_type === "cup" && m.round === "playoff")
        .filter((m) => !isCurrentlyLive(m));

      return { liveMatches, leagueMatches, semiFinals, finals, playoffs };
    }, [matches]);

  const getSemiFinalLabel = (
    match: MatchWithTeams,
    allSemiFinals: MatchWithTeams[]
  ) => {
    const leg1Matches = allSemiFinals.filter((m) => (m.leg ?? 1) === 1);
    const pairIndex = leg1Matches.findIndex(
      (l1) =>
        (l1.home_team_id === match.home_team_id &&
          l1.away_team_id === match.away_team_id) ||
        (l1.home_team_id === match.away_team_id &&
          l1.away_team_id === match.home_team_id)
    );
    const pairNumber = pairIndex >= 0 ? pairIndex + 1 : 1;
    const leg = match.leg ?? 1;
    return `Semi-Final ${pairNumber} — Leg ${leg}`;
  };

  if (isLoading) {
    return (
      <div
        className="flex items-center justify-center h-64"
        role="status"
        aria-label="Loading matches"
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  const totalMatches = matches?.length ?? 0;
  const cupCount = playoffs.length + semiFinals.length + finals.length;

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: "all", label: "All fixtures", count: totalMatches },
    ...(liveMatches.length > 0
      ? [{ id: "live" as const, label: "In play", count: liveMatches.length }]
      : []),
    { id: "league", label: "League", count: leagueMatches.length },
    { id: "cup", label: "Cup", count: cupCount },
  ];

  const showLive =
    (activeTab === "all" || activeTab === "live") && liveMatches.length > 0;
  const showLeague =
    (activeTab === "all" || activeTab === "league") && leagueMatches.length > 0;
  const showCup =
    (activeTab === "all" || activeTab === "cup") && cupCount > 0;

  return (
    <div className="space-y-8">
      {/* ── Masthead & One-Handed Pitchside Filter Bar ──────────────────── */}
      <header className="space-y-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Fixtures &amp; Results
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {competition
              ? `${competition.name} (${competition.format}) — ${totalMatches} scheduled fixtures`
              : `${totalMatches} scheduled fixtures`}
          </p>
        </div>

        {totalMatches > 0 && (
          <div
            role="tablist"
            aria-label="Filter fixtures"
            className="flex flex-wrap gap-2"
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] px-4 rounded-md text-sm font-semibold transition-colors inline-flex items-center gap-2 ${
                    selected
                      ? "bg-primary text-primary-foreground"
                      : "bg-card border border-border text-foreground hover:bg-secondary"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-xs tabular-nums px-1.5 py-0.5 rounded ${
                      selected
                        ? "bg-white/20 text-primary-foreground"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* ── Live Matches ────────────────────────────────────────────────── */}
      {showLive && (
        <section aria-label="Matches in play">
          <SectionHeader title="In play now" count={liveMatches.length} />
          <div className="grid gap-3">
            {liveMatches.map((m) => (
              <div key={m.id}>
                <MatchLabel
                  label={
                    m.match_type === "cup" && m.round === "final"
                      ? "Cup Final"
                      : m.match_type === "cup" && m.round === "playoff"
                      ? "4th-Place Playoff"
                      : m.match_type === "cup"
                      ? getSemiFinalLabel(
                          m,
                          matches?.filter((x) => x.round === "semi_final") ?? []
                        )
                      : "League fixture"
                  }
                />
                <MatchCard match={m} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── League Fixtures ─────────────────────────────────────────────── */}
      {showLeague && (
        <section aria-label="League fixtures" className="space-y-6">
          <SectionHeader title="League phase" count={leagueMatches.length} />

          {leagueMatches.filter((m) => m.status === "not_started").length >
            0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground">
                Upcoming fixtures
              </h3>
              <div className="grid gap-3">
                {leagueMatches
                  .filter((m) => m.status === "not_started")
                  .map((m) => {
                    const matchNumber = leagueMatches.indexOf(m) + 1;
                    return (
                      <div key={m.id}>
                        <MatchLabel label={`Match ${matchNumber}`} />
                        <MatchCard match={m} />
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {leagueMatches.filter((m) => m.status === "finished").length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground">
                Completed results
              </h3>
              <div className="grid gap-3">
                {leagueMatches
                  .filter((m) => m.status === "finished")
                  .map((m) => {
                    const matchNumber = leagueMatches.indexOf(m) + 1;
                    return (
                      <div key={m.id}>
                        <MatchLabel label={`Match ${matchNumber}`} />
                        <MatchCard match={m} />
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ── Cup Fixtures ────────────────────────────────────────────────── */}
      {showCup && (
        <section aria-label="Cup fixtures" className="space-y-6">
          <SectionHeader title="Cup knockout" count={cupCount} />

          {playoffs.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground">
                Qualification playoff
              </h3>
              <div className="grid gap-3">
                {playoffs.map((m) => (
                  <div key={m.id}>
                    <MatchLabel label="4th-Place Playoff" />
                    <MatchCard match={m} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {semiFinals.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground">
                Semi-finals
              </h3>
              <div className="grid gap-3">
                {semiFinals.map((m) => (
                  <div key={m.id}>
                    <MatchLabel label={getSemiFinalLabel(m, semiFinals)} />
                    <MatchCard match={m} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {finals.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground">
                Final
              </h3>
              <div className="grid gap-3">
                {finals.map((m) => (
                  <div key={m.id}>
                    <MatchLabel label="Cup Final" />
                    <MatchCard match={m} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ── Empty State ─────────────────────────────────────────────────── */}
      {totalMatches === 0 && (
        <div className="scoreboard-ticket rounded-lg text-center py-14 px-4">
          <Calendar
            className="h-10 w-10 mx-auto text-muted-foreground mb-3"
            aria-hidden="true"
          />
          <h2 className="text-xl font-bold text-foreground">
            No fixtures scheduled yet
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Fixtures created in the Admin Panel will appear here automatically.
          </p>
        </div>
      )}
    </div>
  );
}