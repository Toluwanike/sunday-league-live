import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchTeams,
  fetchPlayers,
  fetchMatches,
  fetchActiveCompetition,
  fetchAllCompetitions,
} from "@/lib/supabase-helpers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Play, Pause, Square, CircleDot, Shield, Users, Trophy, Pencil, Trash2, Check, X } from "lucide-react";
import type { MatchStatus, EventType, PlayerWithTeam } from "@/lib/supabase-helpers";
import MatchStatusBadge from "@/components/MatchStatusBadge";
import { supabase } from "@/integrations/supabase/client";

// ── Login form ─────────────────────────────────────────────────────────────
// Shown when admin is not logged in
// Uses Supabase email/password auth
function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async () => {
    if (!email || !password) return;
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) setError("Incorrect email or password.");
    setLoading(false);
  };

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Card className="w-full max-w-sm p-6 space-y-4">
        <div className="text-center">
          <Trophy className="h-8 w-8 text-primary mx-auto mb-2" />
          <h1 className="text-xl font-bold">Admin Login</h1>
          <p className="text-sm text-muted-foreground">Talksport League</p>
        </div>
        <div className="space-y-3">
          <Input
            placeholder="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            placeholder="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            // Allow pressing Enter to submit
            onKeyDown={(e) => e.key === "Enter" && handleLogin()}
          />
          {error && <p className="text-xs text-red-500">{error}</p>}
          <Button onClick={handleLogin} className="w-full" disabled={loading}>
            {loading ? "Logging in..." : "Login"}
          </Button>
        </div>
      </Card>
    </div>
  );
}

// ── Admin page ─────────────────────────────────────────────────────────────
export default function AdminPage() {
  const queryClient = useQueryClient();

  // ── Auth state ─────────────────────────────────────────────────────────
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  // ── New competition state ────────────────────────────────────────────────
  const [newCompName, setNewCompName] = useState("");
  const [newCompFormat, setNewCompFormat] = useState("5-a-side");

  // ── Competition edit state ───────────────────────────────────────────────
  const [editingCompId, setEditingCompId] = useState<string | null>(null);
  const [editCompName, setEditCompName] = useState("");
  const [editCompFormat, setEditCompFormat] = useState("5-a-side");
  const [deletingCompId, setDeletingCompId] = useState<string | null>(null);

  // ── Team management state ────────────────────────────────────────────────
  const [newTeamName, setNewTeamName] = useState("");

  // ── Player management state ──────────────────────────────────────────────
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerTeam, setNewPlayerTeam] = useState("");
  const [newPlayerNumber, setNewPlayerNumber] = useState("");
  const [newPlayerPosition, setNewPlayerPosition] = useState("");

  // ── Player edit state ────────────────────────────────────────────────────
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editPlayerName, setEditPlayerName] = useState("");
  const [editPlayerTeam, setEditPlayerTeam] = useState("");
  const [editPlayerNumber, setEditPlayerNumber] = useState("");
  const [deletingPlayerId, setDeletingPlayerId] = useState<string | null>(null);

  // ── Match management state ───────────────────────────────────────────────
  const [homeTeam, setHomeTeam] = useState("");
  const [awayTeam, setAwayTeam] = useState("");
  const [matchDate, setMatchDate] = useState("");
  const [matchType, setMatchType] = useState("league");
  const [matchRound, setMatchRound] = useState("");
  const [matchLeg, setMatchLeg] = useState("");

  // ── Event recording state ────────────────────────────────────────────────
  const [eventMatch, setEventMatch] = useState("");
  const [eventType, setEventType] = useState<EventType>("goal");
  const [eventPlayer, setEventPlayer] = useState("");
  const [eventAssist, setEventAssist] = useState("none");
  const [eventMinute, setEventMinute] = useState("");

  useEffect(() => {
    // Check existing session on mount
    supabase.auth.getSession().then(({ data }) => {
      setIsLoggedIn(!!data.session);
      setIsChecking(false);
    });
    // Listen for login/logout changes
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setIsLoggedIn(!!session);
      }
    );
    return () => listener.subscription.unsubscribe();
  }, []);

  // ── Active competition ─────────────────────────────────────────────────
  // All teams, players and matches are scoped to this competition
  const { data: competition } = useQuery({
    queryKey: ["active-competition"],
    queryFn: fetchActiveCompetition,
    enabled: isLoggedIn,
  });

  const competitionId = competition?.id;

  // ── All competitions — used by the Manage Competitions CRUD section ────
  const { data: allCompetitions } = useQuery({
    queryKey: ["all-competitions"],
    queryFn: fetchAllCompetitions,
    enabled: isLoggedIn,
  });

  // ── Data queries — only run when logged in and competition ID is ready ──
  const { data: teams } = useQuery({
    queryKey: ["teams", competitionId],
    queryFn: () => fetchTeams(competitionId),
    enabled: isLoggedIn && !!competitionId,
  });

  const { data: matches } = useQuery({
    queryKey: ["matches", competitionId],
    queryFn: () => fetchMatches(competitionId),
    enabled: isLoggedIn && !!competitionId,
  });

  const { data: players } = useQuery({
    queryKey: ["players", competitionId],
    queryFn: () => fetchPlayers(undefined, competitionId),
    enabled: isLoggedIn && !!competitionId,
  });

  // ── Auth loading state ─────────────────────────────────────────────────
  if (isChecking) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  // ── Not logged in — show login form ────────────────────────────────────
  if (!isLoggedIn) {
    return <LoginForm />;
  }

  // ── Refresh everything that depends on the list of competitions ────────
  const refreshCompetitions = () => {
    queryClient.invalidateQueries({ queryKey: ["active-competition"] });
    queryClient.invalidateQueries({ queryKey: ["all-competitions"] });
    queryClient.invalidateQueries({ queryKey: ["teams"] });
    queryClient.invalidateQueries({ queryKey: ["players"] });
    queryClient.invalidateQueries({ queryKey: ["matches"] });
  };

  // ── Create ───────────────────────────────────────────────────────────
  // Marks the current active competition as completed, then creates
  // a new one and makes it active
  const startNewCompetition = async () => {
    if (!newCompName.trim()) {
      toast.error("Enter a competition name");
      return;
    }

    // Step 1: mark the current active competition as completed (if one exists)
    if (competitionId) {
      const { error: completeError } = await supabase
        .from("competitions")
        .update({ status: "completed" })
        .eq("id", competitionId);
      if (completeError) {
        toast.error(completeError.message);
        return;
      }
    }

    // Step 2: create the new competition as active
    const { error: insertError } = await supabase.from("competitions").insert({
      name: newCompName.trim(),
      format: newCompFormat,
      status: "active",
    });
    if (insertError) {
      toast.error(insertError.message);
      return;
    }

    toast.success("New competition started!");
    setNewCompName("");
    refreshCompetitions();
  };

  // ── Update ───────────────────────────────────────────────────────────
  const startEditingCompetition = (id: string, name: string, format: string) => {
    setEditingCompId(id);
    setEditCompName(name);
    setEditCompFormat(format);
  };

  const cancelEditingCompetition = () => {
    setEditingCompId(null);
    setEditCompName("");
    setEditCompFormat("5-a-side");
  };

  const saveCompetitionEdit = async () => {
    if (!editingCompId || !editCompName.trim()) return;
    const { error } = await supabase
      .from("competitions")
      .update({ name: editCompName.trim(), format: editCompFormat })
      .eq("id", editingCompId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Competition updated!");
    cancelEditingCompetition();
    refreshCompetitions();
  };

  // ── Delete ───────────────────────────────────────────────────────────
  // Deletes a competition and everything scoped to it, in FK-safe order:
  // match_events/match_lineups -> matches -> players -> teams -> competition
  const deleteCompetition = async (id: string) => {
    setDeletingCompId(id);
    try {
      // Get every match under this competition, since match_events and
      // match_lineups reference matches, not competitions, directly
      const { data: compMatches, error: matchesError } = await supabase
        .from("matches")
        .select("id")
        .eq("competition_id", id);
      if (matchesError) throw matchesError;

      const matchIds = compMatches?.map((m) => m.id) ?? [];

      if (matchIds.length > 0) {
        const { error: eventsError } = await supabase
          .from("match_events")
          .delete()
          .in("match_id", matchIds);
        if (eventsError) throw eventsError;

        const { error: lineupsError } = await supabase
          .from("match_lineups")
          .delete()
          .in("match_id", matchIds);
        if (lineupsError) throw lineupsError;

        const { error: deleteMatchesError } = await supabase
          .from("matches")
          .delete()
          .eq("competition_id", id);
        if (deleteMatchesError) throw deleteMatchesError;
      }

      const { error: playersError } = await supabase
        .from("players")
        .delete()
        .eq("competition_id", id);
      if (playersError) throw playersError;

      const { error: teamsError } = await supabase
        .from("teams")
        .delete()
        .eq("competition_id", id);
      if (teamsError) throw teamsError;

      const { error: compError } = await supabase
        .from("competitions")
        .delete()
        .eq("id", id);
      if (compError) throw compError;

      toast.success("Competition deleted");
      refreshCompetitions();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to delete competition";
      toast.error(message);
    } finally {
      setDeletingCompId(null);
    }
  };

  const confirmDeleteCompetition = (id: string, name: string) => {
    const confirmed = window.confirm(
      `Delete "${name}" and all its teams, players, matches and events? This can't be undone.`
    );
    if (confirmed) deleteCompetition(id);
  };

  // ── Team management ────────────────────────────────────────────────────
  const addTeam = async () => {
    if (!newTeamName.trim()) return;
    // Link the new team to the active competition
    const { error } = await supabase.from("teams").insert({
      name: newTeamName.trim(),
      competition_id: competitionId,
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Team added!");
      setNewTeamName("");
      queryClient.invalidateQueries({ queryKey: ["teams", competitionId] });
    }
  };

  // ── Player management ──────────────────────────────────────────────────
  const addPlayer = async () => {
    if (!newPlayerName.trim() || !newPlayerTeam) return;
    // Link the new player to the active competition
    const { error } = await supabase.from("players").insert({
      name: newPlayerName.trim(),
      team_id: newPlayerTeam,
      jersey_number: newPlayerNumber ? parseInt(newPlayerNumber) : null,
      competition_id: competitionId,
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Player added!");
      setNewPlayerName("");
      setNewPlayerNumber("");
      setNewPlayerPosition("");
      queryClient.invalidateQueries({ queryKey: ["players", competitionId] });
    }
  };

  // ── Edit an existing player ─────────────────────────────────────────────
  const startEditingPlayer = (p: PlayerWithTeam) => {
    setEditingPlayerId(p.id);
    setEditPlayerName(p.name);
    setEditPlayerTeam(p.team_id ?? "");
    setEditPlayerNumber(p.jersey_number ? String(p.jersey_number) : "");
  };

  const cancelEditingPlayer = () => {
    setEditingPlayerId(null);
    setEditPlayerName("");
    setEditPlayerTeam("");
    setEditPlayerNumber("");
  };

  const savePlayerEdit = async () => {
    if (!editingPlayerId || !editPlayerName.trim() || !editPlayerTeam) return;
    const { error } = await supabase
      .from("players")
      .update({
        name: editPlayerName.trim(),
        team_id: editPlayerTeam,
        jersey_number: editPlayerNumber ? parseInt(editPlayerNumber) : null,
      })
      .eq("id", editingPlayerId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Player updated!");
    cancelEditingPlayer();
    queryClient.invalidateQueries({ queryKey: ["players", competitionId] });
  };

  // ── Remove a player who's no longer around ──────────────────────────────
  const deletePlayer = async (id: string) => {
    setDeletingPlayerId(id);
    const { error } = await supabase.from("players").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Player removed");
      queryClient.invalidateQueries({ queryKey: ["players", competitionId] });
    }
    setDeletingPlayerId(null);
  };

  const confirmDeletePlayer = (id: string, name: string) => {
    if (window.confirm(`Remove ${name}? This can't be undone.`)) {
      deletePlayer(id);
    }
  };

  // ── Match management ───────────────────────────────────────────────────
  const createMatch = async () => {
    if (!homeTeam || !awayTeam || homeTeam === awayTeam) {
      toast.error("Select two different teams");
      return;
    }
    // Link the new match to the active competition
    const { error } = await supabase.from("matches").insert({
      home_team_id: homeTeam,
      away_team_id: awayTeam,
      match_date: matchDate || new Date().toISOString(),
      match_type: matchType,
      round: matchRound || null,
      leg: matchLeg ? parseInt(matchLeg) : null,
      competition_id: competitionId,
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Match created!");
      setHomeTeam("");
      setAwayTeam("");
      setMatchDate("");
      setMatchRound("");
      setMatchLeg("");
      queryClient.invalidateQueries({ queryKey: ["matches", competitionId] });
    }
  };

  const updateMatchStatus = async (matchId: string, status: MatchStatus) => {
    const { error } = await supabase
      .from("matches")
      .update({ status })
      .eq("id", matchId);
    if (error) toast.error(error.message);
    else queryClient.invalidateQueries({ queryKey: ["matches", competitionId] });
  };

  // ── Event recording ────────────────────────────────────────────────────
  const selectedMatch = matches?.find((m) => m.id === eventMatch);

  // Only show players from the two teams in the selected match
  const matchPlayers =
    players?.filter(
      (p: PlayerWithTeam) =>
        selectedMatch &&
        (p.team_id === selectedMatch.home_team_id ||
          p.team_id === selectedMatch.away_team_id)
    ) ?? [];

  const recordEvent = async () => {
    if (!eventMatch || !eventPlayer || !eventMinute) {
      toast.error("Fill in all fields");
      return;
    }
    const { error } = await supabase.from("match_events").insert({
      match_id: eventMatch,
      event_type: eventType,
      player_id: eventPlayer,
      assist_player_id: eventAssist && eventAssist !== "none" ? eventAssist : null,
      minute: parseInt(eventMinute),
    });
    if (error) {
      toast.error(error.message);
      return;
    }

    // If a goal was recorded, increment the score for the correct team
    if (eventType === "goal" && selectedMatch) {
      const scoringPlayer = players?.find((p: PlayerWithTeam) => p.id === eventPlayer);
      if (scoringPlayer) {
        const isHome = scoringPlayer.team_id === selectedMatch.home_team_id;
        await supabase
          .from("matches")
          .update(
            isHome
              ? { home_score: selectedMatch.home_score + 1 }
              : { away_score: selectedMatch.away_score + 1 }
          )
          .eq("id", eventMatch);
      }
    }

    toast.success("Event recorded!");
    setEventMinute("");
    setEventPlayer("");
    setEventAssist("none");
    queryClient.invalidateQueries({ queryKey: ["matches", competitionId] });
    queryClient.invalidateQueries({ queryKey: ["match-events"] });
    queryClient.invalidateQueries({ queryKey: ["all-events", competitionId] });
  };

  // Matches available for controls and event recording
  const liveMatches =
    matches?.filter(
      (m) => m.status === "live" || m.status === "paused"
    ) ?? [];
  const notStarted = matches?.filter((m) => m.status === "not_started") ?? [];

  return (
    <div className="space-y-8 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Admin Panel</h1>
        {/* Show which competition is active */}
        {competition && (
          <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full font-semibold">
            {competition.name}
          </span>
        )}
      </div>

      {/* ── Manage Competitions (CRUD) ────────────────────────────────── */}
      <Card className="p-4 space-y-3">
        <h2 className="font-semibold flex items-center gap-2">
          <Trophy className="h-4 w-4 text-primary" /> Manage Competitions
        </h2>

        {/* List of all competitions with inline edit/delete */}
        <div className="space-y-2">
          {allCompetitions?.map((c) => (
            <div
              key={c.id}
              className="p-2 rounded-lg bg-secondary/50 space-y-2"
            >
              {editingCompId === c.id ? (
                // ── Edit mode ──
                <div className="space-y-2">
                  <Input
                    value={editCompName}
                    onChange={(e) => setEditCompName(e.target.value)}
                    placeholder="Competition name"
                  />
                  <Select value={editCompFormat} onValueChange={setEditCompFormat}>
                    <SelectTrigger>
                      <SelectValue placeholder="Format" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5-a-side">5-a-side</SelectItem>
                      <SelectItem value="8-a-side">8-a-side</SelectItem>
                      <SelectItem value="11-a-side">11-a-side</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={saveCompetitionEdit} className="flex-1">
                      <Check className="h-3 w-3 mr-1" /> Save
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={cancelEditingCompetition}
                      className="flex-1"
                    >
                      <X className="h-3 w-3 mr-1" /> Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                // ── Display mode ──
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{c.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.format} · {c.status}
                    </p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => startEditingCompetition(c.id, c.name, c.format)}
                    >
                      <Pencil className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => confirmDeleteCompetition(c.id, c.name)}
                      disabled={deletingCompId === c.id}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
          {(!allCompetitions || allCompetitions.length === 0) && (
            <p className="text-xs text-muted-foreground">No competitions yet.</p>
          )}
        </div>

        {/* Create a new competition */}
        <div className="pt-2 border-t space-y-2">
          <p className="text-xs text-muted-foreground">
            Starting a new competition marks the current active one as completed.
          </p>
          <Input
            placeholder="Competition name (e.g. Season 2)"
            value={newCompName}
            onChange={(e) => setNewCompName(e.target.value)}
          />
          <Select value={newCompFormat} onValueChange={setNewCompFormat}>
            <SelectTrigger>
              <SelectValue placeholder="Format" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="5-a-side">5-a-side</SelectItem>
              <SelectItem value="8-a-side">8-a-side</SelectItem>
              <SelectItem value="11-a-side">11-a-side</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={startNewCompetition} className="w-full">
            <Plus className="h-4 w-4 mr-1" /> Start New Competition
          </Button>
        </div>
      </Card>

      {/* ── Add Team ───────────────────────────────────────────────────── */}
      <Card className="p-4 space-y-3">
        <h2 className="font-semibold flex items-center gap-2">
          <Shield className="h-4 w-4 text-primary" /> Add Team
        </h2>
        <div className="flex gap-2">
          <Input
            placeholder="Team name"
            value={newTeamName}
            onChange={(e) => setNewTeamName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTeam()}
          />
          <Button onClick={addTeam} size="sm">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </Card>

      {/* ── Add Player ─────────────────────────────────────────────────── */}
      <Card className="p-4 space-y-3">
        <h2 className="font-semibold flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" /> Add Player
        </h2>
        <div className="grid grid-cols-2 gap-2">
          <Input
            placeholder="Player name"
            value={newPlayerName}
            onChange={(e) => setNewPlayerName(e.target.value)}
          />
          <Select value={newPlayerTeam} onValueChange={setNewPlayerTeam}>
            <SelectTrigger>
              <SelectValue placeholder="Team" />
            </SelectTrigger>
            <SelectContent>
              {teams?.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            placeholder="Jersey number"
            type="number"
            value={newPlayerNumber}
            onChange={(e) => setNewPlayerNumber(e.target.value)}
          />
          <Input
            placeholder="Position"
            value={newPlayerPosition}
            onChange={(e) => setNewPlayerPosition(e.target.value)}
          />
        </div>
        <Button onClick={addPlayer} size="sm" className="w-full">
          <Plus className="h-4 w-4 mr-1" /> Add Player
        </Button>
      </Card>

      {/* ── Manage Players ────────────────────────────────────────────── */}
      {players && players.length > 0 && (
        <Card className="p-4 space-y-3">
          <h2 className="font-semibold flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" /> Manage Players
          </h2>
          <div className="space-y-2">
            {players.map((p: PlayerWithTeam) => (
              <div key={p.id} className="p-2 rounded-lg bg-secondary/50 space-y-2">
                {editingPlayerId === p.id ? (
                  // ── Edit mode ──
                  <div className="space-y-2">
                    <Input
                      value={editPlayerName}
                      onChange={(e) => setEditPlayerName(e.target.value)}
                      placeholder="Player name"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Select value={editPlayerTeam} onValueChange={setEditPlayerTeam}>
                        <SelectTrigger>
                          <SelectValue placeholder="Team" />
                        </SelectTrigger>
                        <SelectContent>
                          {teams?.map((t) => (
                            <SelectItem key={t.id} value={t.id}>
                              {t.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        type="number"
                        placeholder="Jersey #"
                        value={editPlayerNumber}
                        onChange={(e) => setEditPlayerNumber(e.target.value)}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={savePlayerEdit} className="flex-1">
                        <Check className="h-3 w-3 mr-1" /> Save
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={cancelEditingPlayer}
                        className="flex-1"
                      >
                        <X className="h-3 w-3 mr-1" /> Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  // ── Display mode ──
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {p.name} {p.jersey_number ? `#${p.jersey_number}` : ""}
                      </p>
                      <p className="text-xs text-muted-foreground">{p.team?.name}</p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button size="sm" variant="outline" onClick={() => startEditingPlayer(p)}>
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => confirmDeletePlayer(p.id, p.name)}
                        disabled={deletingPlayerId === p.id}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ── Create Match ───────────────────────────────────────────────── */}
      <Card className="p-4 space-y-3">
        <h2 className="font-semibold">Create Match</h2>
        <div className="grid grid-cols-2 gap-2">
          <Select value={homeTeam} onValueChange={setHomeTeam}>
            <SelectTrigger>
              <SelectValue placeholder="Home team" />
            </SelectTrigger>
            <SelectContent>
              {teams?.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={awayTeam} onValueChange={setAwayTeam}>
            <SelectTrigger>
              <SelectValue placeholder="Away team" />
            </SelectTrigger>
            <SelectContent>
              {teams?.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Match date and time */}
        <Input
          type="datetime-local"
          value={matchDate}
          onChange={(e) => setMatchDate(e.target.value)}
        />

        {/* Match type — league or cup */}
        <Select value={matchType} onValueChange={setMatchType}>
          <SelectTrigger>
            <SelectValue placeholder="Match type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="league">League</SelectItem>
            <SelectItem value="cup">Cup</SelectItem>
          </SelectContent>
        </Select>

        {/* Cup-specific fields — only shown for cup matches */}
        {matchType === "cup" && (
          <div className="grid grid-cols-2 gap-2">
            <Select value={matchRound} onValueChange={setMatchRound}>
              <SelectTrigger>
                <SelectValue placeholder="Round" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="playoff">Qualification Playoff</SelectItem>
                <SelectItem value="semi_final">Semi Final</SelectItem>
                <SelectItem value="final">Final</SelectItem>
              </SelectContent>
            </Select>
            {/* Leg only needed for semi finals */}
            {matchRound === "semi_final" && (
              <Select value={matchLeg} onValueChange={setMatchLeg}>
                <SelectTrigger>
                  <SelectValue placeholder="Leg" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Leg 1</SelectItem>
                  <SelectItem value="2">Leg 2</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>
        )}

        <Button onClick={createMatch} className="w-full">
          Create Match
        </Button>
      </Card>

      {/* ── Match Controls ─────────────────────────────────────────────── */}
      {(notStarted.length > 0 || liveMatches.length > 0) && (
        <Card className="p-4 space-y-3">
          <h2 className="font-semibold">Match Controls</h2>
          {[...notStarted, ...liveMatches].map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between gap-2 p-2 rounded-lg bg-secondary/50"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">
                  {m.home_team.name} vs {m.away_team.name}
                </p>
                <MatchStatusBadge status={m.status} />
              </div>
              <div className="flex gap-1">
                {m.status === "not_started" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateMatchStatus(m.id, "live")}
                  >
                    <Play className="h-3 w-3" />
                  </Button>
                )}
                {m.status === "live" && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateMatchStatus(m.id, "paused")}
                    >
                      <Pause className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateMatchStatus(m.id, "finished")}
                    >
                      <Square className="h-3 w-3" />
                    </Button>
                  </>
                )}
                {m.status === "paused" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateMatchStatus(m.id, "live")}
                  >
                    <Play className="h-3 w-3" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}

      {/* ── Record Event ───────────────────────────────────────────────── */}
      <Card className="p-4 space-y-3">
        <h2 className="font-semibold flex items-center gap-2">
          <CircleDot className="h-4 w-4 text-primary" /> Record Event
        </h2>

        {/* Only live matches can have events recorded */}
        <Select value={eventMatch} onValueChange={setEventMatch}>
          <SelectTrigger>
            <SelectValue placeholder="Select match" />
          </SelectTrigger>
          <SelectContent>
            {liveMatches.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.home_team.name} vs {m.away_team.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="grid grid-cols-2 gap-2">
          <Select
            value={eventType}
            onValueChange={(v) => setEventType(v as EventType)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="goal">⚽ Goal</SelectItem>
              <SelectItem value="yellow_card">🟨 Yellow Card</SelectItem>
              <SelectItem value="red_card">🟥 Red Card</SelectItem>
              <SelectItem value="substitution">🔄 Substitution</SelectItem>
            </SelectContent>
          </Select>
          <Input
            placeholder="Minute"
            type="number"
            value={eventMinute}
            onChange={(e) => setEventMinute(e.target.value)}
          />
        </div>

        <Select value={eventPlayer} onValueChange={setEventPlayer}>
          <SelectTrigger>
            <SelectValue placeholder="Player" />
          </SelectTrigger>
          <SelectContent>
            {matchPlayers.map((p: PlayerWithTeam) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} ({p.team?.name})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Assist selector — only shown for goals */}
        {eventType === "goal" && (
          <Select value={eventAssist} onValueChange={setEventAssist}>
            <SelectTrigger>
              <SelectValue placeholder="Assist (optional)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              {matchPlayers.map((p: PlayerWithTeam) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Button onClick={recordEvent} className="w-full">
          Record Event
        </Button>
      </Card>
    </div>
  );
}




