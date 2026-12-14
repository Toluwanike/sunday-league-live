import { useQuery } from "@tanstack/react-query";
import {
  fetchTeams,
  fetchPlayers,
  fetchActiveCompetition,
  type PlayerWithTeam,
} from "@/lib/supabase-helpers";
import { Shield } from "lucide-react";

export default function TeamsPage() {
  const { data: competition, isLoading: compLoading } = useQuery({
    queryKey: ["active-competition"],
    queryFn: fetchActiveCompetition,
  });

  const competitionId = competition?.id;

  const { data: teams, isLoading: teamsLoading } = useQuery({
    queryKey: ["teams", competitionId],
    queryFn: () => fetchTeams(competitionId),
    enabled: !!competitionId,
  });

  const { data: players } = useQuery({
    queryKey: ["players", competitionId],
    queryFn: () => fetchPlayers(undefined, competitionId),
    enabled: !!competitionId,
  });

  if (compLoading || teamsLoading) {
    return (
      <div
        className="flex items-center justify-center h-64"
        role="status"
        aria-label="Loading clubs and squads"
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Clubs &amp; Squad Lists
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {competition
              ? `${competition.name} (${competition.format}) — Registered rosters and shirt numbers`
              : "Registered club rosters and shirt numbers"}
          </p>
        </div>
        {teams && teams.length > 0 && (
          <span className="text-xs font-semibold text-muted-foreground tabular-nums">
            {teams.length} {teams.length === 1 ? "club" : "clubs"}
          </span>
        )}
      </header>

      {(!teams || teams.length === 0) && (
        <div className="scoreboard-ticket rounded-lg text-center py-14 px-4">
          <Shield
            className="h-10 w-10 mx-auto text-muted-foreground mb-3"
            aria-hidden="true"
          />
          <h2 className="text-xl font-bold text-foreground">
            No clubs registered yet
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Add teams and players in the Admin Panel to populate the squad sheets.
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {teams?.map((team) => {
          const teamPlayers = (players ?? [])
            .filter((p: PlayerWithTeam) => p.team_id === team.id)
            .sort((a, b) => {
              const numA = a.jersey_number ?? 999;
              const numB = b.jersey_number ?? 999;
              if (numA !== numB) return numA - numB;
              return a.name.localeCompare(b.name);
            });

          return (
            <section
              key={team.id}
              aria-labelledby={`club-${team.id}`}
              className="scoreboard-ticket rounded-lg overflow-hidden flex flex-col"
            >
              {/* Club Header */}
              <div className="px-4 py-3.5 border-b border-border bg-secondary/50 flex items-center justify-between gap-2">
                <h2
                  id={`club-${team.id}`}
                  className="font-display text-2xl font-bold text-foreground truncate"
                >
                  {team.name}
                </h2>
                <span className="text-xs font-semibold tabular-nums text-muted-foreground shrink-0">
                  {teamPlayers.length}{" "}
                  {teamPlayers.length === 1 ? "player" : "players"}
                </span>
              </div>

              {/* Squad Roster Table */}
              {teamPlayers.length > 0 ? (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-muted-foreground">
                      <th className="text-left py-2 px-4 font-semibold w-12">
                        No.
                      </th>
                      <th className="text-left py-2 px-2 font-semibold">
                        Player
                      </th>
                      <th className="text-right py-2 px-4 font-semibold">
                        Role
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {teamPlayers.map((p: PlayerWithTeam) => (
                      <tr
                        key={p.id}
                        className="border-b last:border-b-0 border-border/70"
                      >
                        <td className="py-2.5 px-4 tabular-nums font-semibold text-muted-foreground">
                          {p.jersey_number ?? "–"}
                        </td>
                        <td className="py-2.5 px-2 font-medium text-foreground">
                          {p.name}
                        </td>
                        <td className="py-2.5 px-4 text-right text-xs text-muted-foreground">
                          {p.position ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="p-4 text-sm text-muted-foreground">
                  No players registered on this squad yet.
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}