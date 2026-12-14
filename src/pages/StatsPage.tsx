import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  fetchActiveCompetition,
  fetchAllEvents,
  fetchPlayers,
  type MatchEventWithPlayer,
  type PlayerWithTeam,
} from "@/lib/supabase-helpers";
import { Users } from "lucide-react";

type SortMode = "goals" | "assists" | "cards";

type PlayerStat = {
  id: string;
  name: string;
  teamName: string;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
};

export default function StatsPage() {
  const [sortBy, setSortBy] = useState<SortMode>("goals");

  const { data: competition, isLoading: compLoading } = useQuery({
    queryKey: ["active-competition"],
    queryFn: fetchActiveCompetition,
  });

  const competitionId = competition?.id;

  const { data: players, isLoading: playersLoading } = useQuery({
    queryKey: ["players", competitionId],
    queryFn: () => fetchPlayers(undefined, competitionId),
    enabled: !!competitionId,
  });

  const { data: events, isLoading: eventsLoading } = useQuery({
    queryKey: ["all-events", competitionId],
    queryFn: () => fetchAllEvents(competitionId),
    enabled: !!competitionId,
    refetchInterval: 10000,
  });

  const stats = useMemo(() => {
    if (!players || !events) return [];

    const map = new Map<string, PlayerStat>();

    players.forEach((p: PlayerWithTeam) => {
      map.set(p.id, {
        id: p.id,
        name: p.name,
        teamName: p.team?.name ?? "Unassigned",
        goals: 0,
        assists: 0,
        yellowCards: 0,
        redCards: 0,
      });
    });

    events.forEach((e: MatchEventWithPlayer) => {
      if (e.player_id) {
        const player = map.get(e.player_id);
        if (player) {
          if (e.event_type === "goal") player.goals += 1;
          if (e.event_type === "yellow_card") player.yellowCards += 1;
          if (e.event_type === "red_card") player.redCards += 1;
        }
      }
      if (e.event_type === "goal" && e.assist_player_id) {
        const assister = map.get(e.assist_player_id);
        if (assister) assister.assists += 1;
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      if (sortBy === "assists") {
        return (
          b.assists - a.assists ||
          b.goals - a.goals ||
          a.name.localeCompare(b.name)
        );
      }
      if (sortBy === "cards") {
        const aCards = a.redCards * 3 + a.yellowCards;
        const bCards = b.redCards * 3 + b.yellowCards;
        return (
          bCards - aCards ||
          b.redCards - a.redCards ||
          b.yellowCards - a.yellowCards ||
          a.name.localeCompare(b.name)
        );
      }
      return (
        b.goals - a.goals ||
        b.assists - a.assists ||
        a.name.localeCompare(b.name)
      );
    });
  }, [players, events, sortBy]);

  if (compLoading || playersLoading || eventsLoading) {
    return (
      <div
        className="flex items-center justify-center h-64"
        role="status"
        aria-label="Loading player statistics"
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  const sortTabs: { id: SortMode; label: string }[] = [
    { id: "goals", label: "Golden Boot (Goals)" },
    { id: "assists", label: "Playmakers (Assists)" },
    { id: "cards", label: "Discipline (Cards)" },
  ];

  return (
    <div className="space-y-6">
      {/* ── Masthead & One-Tap Leaderboard Switcher ─────────────────────── */}
      <header className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
              Player Statistics
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {competition
                ? `${competition.name} (${competition.format}) — Goals, assists and disciplinary record across league and cup`
                : "Goals, assists and disciplinary record across league and cup"}
            </p>
          </div>
          {stats.length > 0 && (
            <span className="text-xs font-semibold text-muted-foreground tabular-nums">
              {stats.length} registered {stats.length === 1 ? "player" : "players"}
            </span>
          )}
        </div>

        {stats.length > 0 && (
          <div
            role="tablist"
            aria-label="Sort player statistics"
            className="flex flex-wrap gap-2"
          >
            {sortTabs.map((tab) => {
              const selected = sortBy === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setSortBy(tab.id)}
                  className={`min-h-[44px] px-4 rounded-md text-sm font-semibold transition-colors ${
                    selected
                      ? "bg-primary text-primary-foreground"
                      : "bg-card border border-border text-foreground hover:bg-secondary"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* ── Player Leaderboard Ledger ───────────────────────────────────── */}
      <div className="scoreboard-ticket rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary/70 text-muted-foreground">
                <th className="text-left py-3 px-3 font-semibold w-12">Pos</th>
                <th className="text-left py-3 px-3 font-semibold min-w-[140px]">
                  Player
                </th>
                <th className="text-left py-3 px-3 font-semibold hidden sm:table-cell">
                  Club
                </th>
                <th
                  className="text-center py-3 px-2.5 font-semibold"
                  title="Goals scored"
                >
                  <abbr title="Goals" className="no-underline">
                    G
                  </abbr>
                </th>
                <th
                  className="text-center py-3 px-2.5 font-semibold"
                  title="Assists"
                >
                  <abbr title="Assists" className="no-underline">
                    A
                  </abbr>
                </th>
                <th
                  className="text-center py-3 px-2.5 font-semibold"
                  title="Yellow cards"
                >
                  <abbr title="Yellow cards" className="no-underline">
                    YC
                  </abbr>
                </th>
                <th
                  className="text-center py-3 px-3 font-semibold"
                  title="Red cards"
                >
                  <abbr title="Red cards" className="no-underline">
                    RC
                  </abbr>
                </th>
              </tr>
            </thead>
            <tbody>
              {stats.map((p, i) => {
                const isLeader =
                  i === 0 &&
                  ((sortBy === "goals" && p.goals > 0) ||
                    (sortBy === "assists" && p.assists > 0) ||
                    (sortBy === "cards" && p.yellowCards + p.redCards > 0));

                return (
                  <tr
                    key={p.id}
                    className={`border-b last:border-b-0 border-border transition-colors ${
                      isLeader
                        ? "bg-primary/5 hover:bg-primary/10"
                        : "hover:bg-secondary/40"
                    }`}
                  >
                    <td className="py-3 px-3 tabular-nums font-semibold text-muted-foreground">
                      {isLeader ? (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-primary text-primary-foreground text-xs font-bold">
                          1
                        </span>
                      ) : (
                        i + 1
                      )}
                    </td>

                    <td className="py-3 px-3">
                      <p className="font-semibold text-foreground">{p.name}</p>
                      <p className="text-xs text-muted-foreground sm:hidden">
                        {p.teamName}
                      </p>
                    </td>

                    <td className="py-3 px-3 text-muted-foreground hidden sm:table-cell">
                      {p.teamName}
                    </td>

                    <td
                      className={`text-center py-3 px-2.5 tabular-nums ${
                        sortBy === "goals"
                          ? "font-bold text-primary"
                          : "font-semibold text-foreground"
                      }`}
                    >
                      {p.goals}
                    </td>

                    <td
                      className={`text-center py-3 px-2.5 tabular-nums ${
                        sortBy === "assists"
                          ? "font-bold text-primary"
                          : "text-foreground"
                      }`}
                    >
                      {p.assists}
                    </td>

                    <td
                      className={`text-center py-3 px-2.5 tabular-nums ${
                        sortBy === "cards" && p.yellowCards > 0
                          ? "font-bold text-foreground"
                          : "text-muted-foreground"
                      }`}
                    >
                      {p.yellowCards}
                    </td>

                    <td
                      className={`text-center py-3 px-3 tabular-nums ${
                        p.redCards > 0
                          ? "font-bold text-destructive"
                          : "text-muted-foreground"
                      }`}
                    >
                      {p.redCards}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {stats.length === 0 && (
          <div className="text-center py-14 px-4">
            <Users
              className="h-9 w-9 mx-auto text-muted-foreground mb-2"
              aria-hidden="true"
            />
            <p className="font-semibold text-foreground">
              No player statistics yet
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Goals, assists, and cards logged during matches will appear here automatically.
            </p>
          </div>
        )}

        {stats.length > 0 && (
          <div className="px-4 py-3 border-t border-border bg-secondary/40 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>G = Goals, A = Assists, YC = Yellow cards, RC = Red cards</span>
            <span>Includes league and cup fixtures</span>
          </div>
        )}
      </div>
    </div>
  );
}