// Imports the pre-configured Supabase client
import { supabase } from "@/integrations/supabase/client";
// Imports the TypeScript types that mirror the Supabase database schema
import type { Database } from "@/integrations/supabase/types";

// ─── Row Types ────────────────────────────────────────────────────────────────
// These map directly to each table's row shape in the database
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
  league_winner: Team | null; // null if league phase not completed yet
  cup_winner: Team | null;    // null if cup not completed yet
};

// Match row with both team objects joined
export type MatchWithTeams = Match & {
  home_team: Team;
  away_team: Team;
};

// Match event with scorer and optional assist player joined
export type MatchEventWithPlayer = MatchEvent & {
  player: Player;
  assist_player: Player | null; // null if no assist was recorded
};

// Player with their team joined
export type PlayerWithTeam = Player & {
  team: Team;
};

// ─── Competition Helpers ──────────────────────────────────────────────────────

// Fetches the single active competition
// This is what the dashboard, standings, matches and cup pages use by default
// There should only ever be one active competition at a time
export async function fetchActiveCompetition(): Promise<CompetitionWithWinners | null> {
  const { data, error } = await supabase
    .from("competitions")
    .select(`
      *,
      league_winner:teams!competitions_league_winner_id_fkey(*),
      cup_winner:teams!competitions_cup_winner_id_fkey(*)
    `)
    .eq("status", "active")
    .maybeSingle(); // maybeSingle returns null instead of throwing if no row found
  if (error) throw error;
  return data as CompetitionWithWinners | null;
}

// Fetches all competitions ordered by most recent first
// Used by the History page to list all past and active editions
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
  return data as CompetitionWithWinners[];
}

// Fetches all completed competitions only
// Used by the History page to show past editions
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
  return data as CompetitionWithWinners[];
}

// Fetches a single competition by ID with winners joined
// Used by the History detail page when viewing a specific past edition
export async function fetchCompetition(id: string): Promise<CompetitionWithWinners | null> {
  const { data, error } = await supabase
    .from("competitions")
    .select(`
      *,
      league_winner:teams!competitions_league_winner_id_fkey(*),
      cup_winner:teams!competitions_cup_winner_id_fkey(*)
    `)
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as CompetitionWithWinners;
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

// Copies all teams and players from one competition into another.
// Teams and players are re-inserted as NEW rows under the new competition_id
// (since every team/player row belongs to exactly one competition).
async function copyTeamsAndPlayers(fromCompetitionId: string, toCompetitionId: string) {
  // Step 1: fetch old teams
  const { data: oldTeams, error: teamsError } = await supabase
    .from("teams")
    .select("*")
    .eq("competition_id", fromCompetitionId);
  if (teamsError) throw teamsError;
  if (!oldTeams || oldTeams.length === 0) return;

  // Step 2: insert new teams with the same names under the new competition
  const { data: newTeams, error: insertTeamsError } = await supabase
    .from("teams")
    .insert(oldTeams.map((t) => ({ name: t.name, competition_id: toCompetitionId })))
    .select();
  if (insertTeamsError) throw insertTeamsError;

  // Map old team id -> new team id (matched by name, since names carry over)
  const teamIdMap = new Map<string, string>();
  oldTeams.forEach((oldTeam) => {
    const match = newTeams?.find((nt) => nt.name === oldTeam.name);
    if (match) teamIdMap.set(oldTeam.id, match.id);
  });

  // Step 3: fetch old players
  const { data: oldPlayers, error: playersError } = await supabase
    .from("players")
    .select("*")
    .eq("competition_id", fromCompetitionId);
  if (playersError) throw playersError;
  if (!oldPlayers || oldPlayers.length === 0) return;

  // Step 4: insert new players, pointing to the NEW team ids
  const newPlayers = oldPlayers
    .map((p) => {
      const newTeamId = teamIdMap.get(p.team_id);
      if (!newTeamId) return null; // skip if team wasn't carried over correctly
      return {
        name: p.name,
        team_id: newTeamId,
        jersey_number: p.jersey_number,
        position: p.position,
        competition_id: toCompetitionId,
      };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  if (newPlayers.length > 0) {
    const { error: insertPlayersError } = await supabase.from("players").insert(newPlayers);
    if (insertPlayersError) throw insertPlayersError;
  }
}

// Ends the current active competition and starts a new one, carrying over
// the same teams and players (as fresh rows scoped to the new competition).
// This is the function the admin "Start New Competition" button should call.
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
    await copyTeamsAndPlayers(currentCompetitionId, newCompetition.id);
  }
  return newCompetition;
}

// ─── Team Helpers ─────────────────────────────────────────────────────────────

// Fetches all teams for a specific competition
// Pass competitionId to scope to one edition
// Without it, returns all teams across all editions (admin use only)
export async function fetchTeams(competitionId?: string) {
  const { data, error } = competitionId
    ? await supabase.from("teams").select("*").eq("competition_id", competitionId).order("name")
    : await supabase.from("teams").select("*").order("name");
  if (error) throw error;
  return data;
}

// ─── Player Helpers ───────────────────────────────────────────────────────────

// Fetches players with their team info joined
// Can filter by teamId or competitionId
// Used by stats page and admin panel
export async function fetchPlayers(teamId?: string, competitionId?: string) {
  const base = supabase.from("players").select("*, team:teams(*)");
  const { data, error } = teamId && competitionId
    ? await base.eq("team_id", teamId).eq("competition_id", competitionId).order("name")
    : teamId
    ? await base.eq("team_id", teamId).order("name")
    : competitionId
    ? await base.eq("competition_id", competitionId).order("name")
    : await base.order("name");
  if (error) throw error;
  return data;
}

// ─── Match Helpers ────────────────────────────────────────────────────────────

// Fetches all matches with both team objects joined
// Always filter by competitionId so league and cup data
// from different editions never bleed into each other
// Optionally also filter by match status
export async function fetchMatches(competitionId?: string, status?: MatchStatus) {
  const base = supabase
    .from("matches")
    .select(`
      *,
      home_team:teams!matches_home_team_id_fkey(*),
      away_team:teams!matches_away_team_id_fkey(*)
    `);
  const { data, error } = competitionId && status
    ? await base.eq("competition_id", competitionId).eq("status", status).order("match_date", { ascending: true })
    : competitionId
    ? await base.eq("competition_id", competitionId).order("match_date", { ascending: true })
    : status
    ? await base.eq("status", status).order("match_date", { ascending: true })
    : await base.order("match_date", { ascending: true });
  if (error) throw error;
  return data as MatchWithTeams[];
}

// Fetches a single match by ID with both teams joined
// Used by the match detail page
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

// Fetches all events for a specific match ordered by minute
// Joins the scorer and optional assist player for each event
// Used by the match detail page timeline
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
  return data as MatchEventWithPlayer[];
}

// Fetches ALL events across all matches for a competition
// Used by the dashboard stats (top scorer, total goals)
// and the stats page player table
export async function fetchAllMatchEvents(competitionId?: string) {
  // First get all match IDs for this competition
  // then fetch events for those matches
  // This is necessary because match_events doesn't have competition_id directly
  const { data: matchIds, error: matchError } = competitionId
    ? await supabase.from("matches").select("id").eq("competition_id", competitionId)
    : await supabase.from("matches").select("id");
  if (matchError) throw matchError;

  const ids = matchIds?.map((m) => m.id) ?? [];
  if (ids.length === 0) return [];

  const { data, error } = await supabase
    .from("match_events")
    .select(`
      *,
      player:players!match_events_player_id_fkey(*),
      assist_player:players!match_events_assist_player_id_fkey(*)
    `)
    .in("match_id", ids) // only events from this competition's matches
    .order("minute", { ascending: true });
  if (error) throw error;
  return data as MatchEventWithPlayer[];
}

// ─── Lineup Helpers ───────────────────────────────────────────────────────────

// Fetches the lineup for a specific match
// Joins each entry with player and team info
// Used by the match detail page lineups section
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
  return data;
}


// Fetches all events across all matches — used by dashboard stats
// No matchId needed — this gets events for ALL matches in a competition
export async function fetchAllEvents(competitionId?: string) {
  // Step 1: get all match IDs for this competition
  const { data: matchIds, error: matchError } = competitionId
    ? await supabase.from("matches").select("id").eq("competition_id", competitionId)
    : await supabase.from("matches").select("id");
  if (matchError) throw matchError;

  const ids = matchIds?.map((m) => m.id) ?? [];
  if (ids.length === 0) return [];

  // Step 2: get all events for those matches with player info joined
  const { data, error } = await supabase
    .from("match_events")
    .select(`
      *,
      player:players!match_events_player_id_fkey(*),
      assist_player:players!match_events_assist_player_id_fkey(*)
    `)
    .in("match_id", ids);
  if (error) throw error;
  return data as MatchEventWithPlayer[];
}