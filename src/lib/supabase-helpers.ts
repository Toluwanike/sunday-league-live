// Imports the pre-configured Supabase client
import { supabase } from "@/integrations/supabase/client";
// Imports the TypeScript types that mirror the Supabase database schema
import type { Database } from "@/integrations/supabase/types";

// ─── Row Types ────────────────────────────────────────────────────────────────
export type Competition = Database["public"]["Tables"]["competitions"]["Row"];
export type Team = Database["public"]["Tables"]["teams"]["Row"];
export type Player = Database["public"]["Tables"]["players"]["Row"];
export type Match = Database["public"]["Tables"]["matches"]["Row"];
export type MatchEvent = Database["public"]["Tables"]["match_events"]["Row"];
export type MatchLineup = Database["public"]["Tables"]["match_lineups"]["Row"];

// ─── Enum Types ───────────────────────────────────────────────────────────────
export type MatchStatus = Database["public"]["Enums"]["match_status"];
export type EventType = Database["public"]["Enums"]["event_type"];

// ─── Composite Types ──────────────────────────────────────────────────────────

// Competition with both winner team objects joined in
export type CompetitionWithWinners = Competition & {
  league_winner: Team | null;
  cup_winner: Team | null;
};

// Match row with both team objects joined (nullable if a team was deleted)
export type MatchWithTeams = Match & {
  home_team: Team | null;
  away_team: Team | null;
};

// Match event with scorer and optional assist player joined (nullable if deleted)
export type MatchEventWithPlayer = MatchEvent & {
  player: Player | null;
  assist_player: Player | null;
};

// Player with their team joined
export type PlayerWithTeam = Player & {
  team: Team | null;
};

// ─── Competition Helpers ──────────────────────────────────────────────────────

// Fetches the latest active competition safely (won't throw if >1 row is active)
export async function fetchActiveCompetition(): Promise<CompetitionWithWinners | null> {
  const { data, error } = await supabase
    .from("competitions")
    .select(`
      *,
      league_winner:teams!competitions_league_winner_id_fkey(*),
      cup_winner:teams!competitions_cup_winner_id_fkey(*)
    `)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data as CompetitionWithWinners | null;
}

// Fetches all competitions ordered by most recent first
export async function fetchAllCompetitions(): Promise<CompetitionWithWinners[]> {
  const { data, error } = await supabase
    .from("competitions")
    .select(`
      *,
      league_winner:teams!competitions_league_winner_id_fkey(*),
      cup_winner:teams!competitions_cup_winner_id_fkey(*)
    `)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as CompetitionWithWinners[];
}

// Fetches all completed competitions only
export async function fetchCompletedCompetitions(): Promise<CompetitionWithWinners[]> {
  const { data, error } = await supabase
    .from("competitions")
    .select(`
      *,
      league_winner:teams!competitions_league_winner_id_fkey(*),
      cup_winner:teams!competitions_cup_winner_id_fkey(*)
    `)
    .eq("status", "completed")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as CompetitionWithWinners[];
}

// Fetches a single competition by ID with winners joined
export async function fetchCompetition(id: string): Promise<CompetitionWithWinners | null> {
  const { data, error } = await supabase
    .from("competitions")
    .select(`
      *,
      league_winner:teams!competitions_league_winner_id_fkey(*),
      cup_winner:teams!competitions_cup_winner_id_fkey(*)
    `)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as CompetitionWithWinners | null;
}

// Ends the currently active competition by marking it "completed".
// Optionally records the league and/or cup winner at the same time.
export async function endCompetition(
  id: string,
  winners?: { leagueWinnerId?: string; cupWinnerId?: string }
) {
  const { data, error } = await supabase
    .from("competitions")
    .update({
      status: "completed",
      league_winner_id: winners?.leagueWinnerId ?? null,
      cup_winner_id: winners?.cupWinnerId ?? null,
    })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as Competition;
}

// Creates a brand new competition and marks it "active".
export async function createCompetition(name: string) {
  const { data, error } = await supabase
    .from("competitions")
    .insert({ name, status: "active" })
    .select()
    .single();
  if (error) throw error;
  return data as Competition;
}

// Ends the current active competition and starts a new one, carrying over
// teams and players in a single atomic RPC round-trip.
export async function startNewCompetition(
  name: string,
  currentCompetitionId?: string,
  winners?: { leagueWinnerId?: string; cupWinnerId?: string }
) {
  if (currentCompetitionId) {
    await endCompetition(currentCompetitionId, winners);
  }
  const newCompetition = await createCompetition(name);
  if (currentCompetitionId) {
    const { error } = await (
      supabase as unknown as {
        rpc: (
          fn: string,
          args: Record<string, unknown>
        ) => Promise<{ error: { message: string } | null }>;
      }
    ).rpc("copy_competition_roster", {
      p_source_comp_id: currentCompetitionId,
      p_target_comp_id: newCompetition.id,
    });
    if (error) throw error;
  }
  return newCompetition;
}

// ─── Team Helpers ─────────────────────────────────────────────────────────────

export async function fetchTeams(competitionId?: string) {
  let query = supabase.from("teams").select("*").order("name");
  if (competitionId) {
    query = query.eq("competition_id", competitionId);
  }
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

// ─── Player Helpers ───────────────────────────────────────────────────────────

export async function fetchPlayers(teamId?: string, competitionId?: string) {
  let query = supabase.from("players").select("*, team:teams(*)").order("name");
  if (teamId) {
    query = query.eq("team_id", teamId);
  }
  if (competitionId) {
    query = query.eq("competition_id", competitionId);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as PlayerWithTeam[];
}

// ─── Match Helpers ────────────────────────────────────────────────────────────

export async function fetchMatches(competitionId?: string, status?: MatchStatus) {
  let query = supabase
    .from("matches")
    .select(`
      *,
      home_team:teams!matches_home_team_id_fkey(*),
      away_team:teams!matches_away_team_id_fkey(*)
    `)
    .order("match_date", { ascending: true });

  if (competitionId) {
    query = query.eq("competition_id", competitionId);
  }
  if (status) {
    query = query.eq("status", status);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as MatchWithTeams[];
}

export async function fetchMatch(id: string) {
  const { data, error } = await supabase
    .from("matches")
    .select(`
      *,
      home_team:teams!matches_home_team_id_fkey(*),
      away_team:teams!matches_away_team_id_fkey(*)
    `)
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as MatchWithTeams;
}

// ─── Match Event Helpers ──────────────────────────────────────────────────────

export async function fetchMatchEvents(matchId: string) {
  const { data, error } = await supabase
    .from("match_events")
    .select(`
      *,
      player:players!match_events_player_id_fkey(*),
      assist_player:players!match_events_assist_player_id_fkey(*)
    `)
    .eq("match_id", matchId)
    .order("minute", { ascending: true });
  if (error) throw error;
  return (data ?? []) as MatchEventWithPlayer[];
}

// Fetches all events for a competition in ONE round-trip using an inner join on matches
export async function fetchAllMatchEvents(competitionId?: string) {
  let query = supabase
    .from("match_events")
    .select(`
      *,
      player:players!match_events_player_id_fkey(*),
      assist_player:players!match_events_assist_player_id_fkey(*),
      match:matches!inner(competition_id)
    `)
    .order("minute", { ascending: true });

  if (competitionId) {
    query = query.eq("match.competition_id", competitionId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as MatchEventWithPlayer[];
}

// Alias kept for backwards compatibility with Dashboard/Stats imports
export async function fetchAllEvents(competitionId?: string) {
  return fetchAllMatchEvents(competitionId);
}

// ─── Lineup Helpers ───────────────────────────────────────────────────────────

export async function fetchMatchLineups(matchId: string) {
  const { data, error } = await supabase
    .from("match_lineups")
    .select(`
      *,
      player:players!match_lineups_player_id_fkey(*),
      team:teams!match_lineups_team_id_fkey(*)
    `)
    .eq("match_id", matchId);
  if (error) throw error;
  return data ?? [];
}