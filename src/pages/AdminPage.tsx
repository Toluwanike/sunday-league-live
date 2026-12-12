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
import { Plus, Play, Pause, Square, CircleDot, Shield, Users, Trophy, Pencil, Trash2, Check, X, Copy } from "lucide-react";
import type { MatchStatus, EventType, PlayerWithTeam } from "@/lib/supabase-helpers";
import MatchStatusBadge from "@/components/MatchStatusBadge";
import { supabase } from "@/integrations/supabase/client";

type AdminMatchEvent = {
  id: string;
  match_id: string | null;
  player_id: string | null;
  assist_player_id: string | null;
  event_type: EventType;
  minute: number;
};

const callRpc = <T = unknown>(fn: string, args: Record<string, unknown>) =>
  (
    supabase as unknown as {
      rpc: (
        fn: string,
        args: Record<string, unknown>
      ) => Promise<{ data: T | null; error: { message: string } | null }>;
    }
  ).rpc(fn, args);

// ── Login form ─────────────────────────────────────────────────────────────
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
  const [carryOverFromId, setCarryOverFromId] = useState("current");

  // ── Roster import state ──────────────────────────────────────────────────
  const [importSourceCompId, setImportSourceCompId] = useState("");
  const [isImportingRoster, setIsImportingRoster] = useState(false);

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

  // ── Match creation state ─────────────────────────────────────────────────
  const [homeTeam, setHomeTeam] = useState("");
  const [awayTeam, setAwayTeam] = useState("");
  const [matchDate, setMatchDate] = useState("");
  const [matchType, setMatchType] = useState("league");
  const [matchRound, setMatchRound] = useState("");
  const [matchLeg, setMatchLeg] = useState("");

  // ── Match rectification state (score, status & match events) ─────────────
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [editHomeScore, setEditHomeScore] = useState("0");
  const [editAwayScore, setEditAwayScore] = useState("0");
  const [editMatchStatus, setEditMatchStatus] = useState<MatchStatus>("finished");

  // ── Add missed event inside match rectification panel ────────────────────
  const [rectifyEventType, setRectifyEventType] = useState<EventType>("goal");
  const [rectifyEventPlayer, setRectifyEventPlayer] = useState("");
  const [rectifyEventAssist, setRectifyEventAssist] = useState("none");
  const [rectifyEventMinute, setRectifyEventMinute] = useState("");

  // ── Edit / delete existing event state ───────────────────────────────────
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editEventType, setEditEventType] = useState<EventType>("goal");
  const [editEventPlayer, setEditEventPlayer] = useState("");
  const [editEventAssist, setEditEventAssist] = useState("none");
  const [editEventMinute, setEditEventMinute] = useState("");
  const [deletingEventId, setDeletingEventId] = useState<string | null>(null);

  // ── Quick live event recording state ─────────────────────────────────────
  const [eventMatch, setEventMatch] = useState("");
  const [eventType, setEventType] = useState<EventType>("goal");
  const [eventPlayer, setEventPlayer] = useState("");
  const [eventAssist, setEventAssist] = useState("none");
  const [eventMinute, setEventMinute] = useState("");

  useEffect(() => {
    let mounted = true;

    const verifySession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        if (mounted) {
          setIsLoggedIn(false);
          setIsChecking(false);
        }
        return;
      }

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        await supabase.auth.signOut({ scope: "local" });
        if (mounted) {
          setIsLoggedIn(false);
          setIsChecking(false);
        }
        return;
      }

      if (mounted) {
        setIsLoggedIn(true);
        setIsChecking(false);
      }
    };

    verifySession();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (mounted) setIsLoggedIn(!!session);
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // ── Active competition ─────────────────────────────────────────────────
  const { data: competition } = useQuery({
    queryKey: ["active-competition"],
    queryFn: fetchActiveCompetition,
    enabled: isLoggedIn,
  });

  const competitionId = competition?.id;

  // ── All competitions ───────────────────────────────────────────────────
  const { data: allCompetitions } = useQuery({
    queryKey: ["all-competitions"],
    queryFn: fetchAllCompetitions,
    enabled: isLoggedIn,
  });

  // ── Data queries ───────────────────────────────────────────────────────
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

  // ── Events for the match open inside Match Controls & Rectification ──────
  const { data: editingMatchEvents } = useQuery({
    queryKey: ["match-events-rectify", editingMatchId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("match_events")
        .select("id, match_id, player_id, assist_player_id, event_type, minute")
        .eq("match_id", editingMatchId!)
        .order("minute", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as AdminMatchEvent[];
    },
    enabled: isLoggedIn && !!editingMatchId,
  });

  if (isChecking) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return <LoginForm />;
  }

  const handleLogout = async () => {
    await supabase.auth.signOut({ scope: "local" });
    setIsLoggedIn(false);
    toast.success("Logged out");
  };

  const refreshCompetitions = () => {
    queryClient.invalidateQueries({ queryKey: ["active-competition"] });
    queryClient.invalidateQueries({ queryKey: ["all-competitions"] });
    queryClient.invalidateQueries({ queryKey: ["teams"] });
    queryClient.invalidateQueries({ queryKey: ["players"] });
    queryClient.invalidateQueries({ queryKey: ["matches"] });
  };

  const refreshMatchAndEvents = async (targetMatchId?: string | null) => {
    await queryClient.invalidateQueries({ queryKey: ["matches", competitionId] });
    queryClient.invalidateQueries({ queryKey: ["match-events"] });
    queryClient.invalidateQueries({ queryKey: ["all-events", competitionId] });

    const matchToSync = targetMatchId ?? editingMatchId;
    if (matchToSync) {
      queryClient.invalidateQueries({ queryKey: ["match-events-rectify", matchToSync] });
      // Keep the open rectification score boxes synced when a goal event is added/edited/deleted
      if (matchToSync === editingMatchId) {
        const { data: freshMatch } = await supabase
          .from("matches")
          .select("home_score, away_score")
          .eq("id", matchToSync)
          .maybeSingle();
        if (freshMatch) {
          setEditHomeScore(String(freshMatch.home_score ?? 0));
          setEditAwayScore(String(freshMatch.away_score ?? 0));
        }
      }
    }
  };

  // ── Copy teams & players from an earlier competition ───────────────────
  const handleImportRoster = async () => {
    if (!competitionId || !importSourceCompId) {
      toast.error("Select a previous competition to copy from");
      return;
    }

    setIsImportingRoster(true);
    const { data, error } = await callRpc<{
      teams_copied: number;
      players_copied: number;
    }>("copy_competition_roster", {
      p_source_comp_id: importSourceCompId,
      p_target_comp_id: competitionId,
    });
    setIsImportingRoster(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    const teamsCount = data?.teams_copied ?? 0;
    const playersCount = data?.players_copied ?? 0;
    toast.success(`Imported ${teamsCount} teams and ${playersCount} players!`);
    setImportSourceCompId("");
    queryClient.invalidateQueries({ queryKey: ["teams", competitionId] });
    queryClient.invalidateQueries({ queryKey: ["players", competitionId] });
  };

  // ── Create competition (with optional automatic roster carryover) ───────
  const startNewCompetition = async () => {
    if (!newCompName.trim()) {
      toast.error("Enter a competition name");
      return;
    }

    const sourceToCopy =
      carryOverFromId === "current"
        ? competitionId
        : carryOverFromId !== "none"
        ? carryOverFromId
        : undefined;

    const { data: newCompId, error } = await callRpc<string>(
      "start_new_competition",
      {
        p_name: newCompName.trim(),
        p_format: newCompFormat,
      }
    );

    if (error) {
      toast.error(error.message);
      return;
    }

    if (sourceToCopy && newCompId) {
      const { data: copyStats, error: copyError } = await callRpc<{
        teams_copied: number;
        players_copied: number;
      }>("copy_competition_roster", {
        p_source_comp_id: sourceToCopy,
        p_target_comp_id: newCompId,
      });

      if (copyError) {
        toast.warning(`Competition started, but roster copy failed: ${copyError.message}`);
      } else {
        toast.success(
          `Competition started with ${copyStats?.teams_copied ?? 0} teams & ${copyStats?.players_copied ?? 0} players carried over!`
        );
      }
    } else {
      toast.success("New competition started!");
    }

    setNewCompName("");
    refreshCompetitions();
  };

  // ── Update competition ─────────────────────────────────────────────────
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

  // ── Delete competition ─────────────────────────────────────────────────
  const deleteCompetition = async (id: string) => {
    setDeletingCompId(id);
    try {
      const { error } = await supabase
        .from("competitions")
        .delete()
        .eq("id", id);
      if (error) throw error;

      toast.success("Competition deleted");
      refreshCompetitions();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to delete competition";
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
    const { error } = await supabase.from("players").insert({
      name: newPlayerName.trim(),
      team_id: newPlayerTeam,
      jersey_number: newPlayerNumber ? parseInt(newPlayerNumber, 10) : null,
      position: newPlayerPosition.trim() || null,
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
        jersey_number: editPlayerNumber ? parseInt(editPlayerNumber, 10) : null,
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

  // ── Match creation & rectification ─────────────────────────────────────
  const createMatch = async () => {
    if (!homeTeam || !awayTeam || homeTeam === awayTeam) {
      toast.error("Select two different teams");
      return;
    }
    const { error } = await supabase.from("matches").insert({
      home_team_id: homeTeam,
      away_team_id: awayTeam,
      match_date: matchDate || new Date().toISOString(),
      match_type: matchType,
      round: matchRound || null,
      leg: matchLeg ? parseInt(matchLeg, 10) : null,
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

  const startEditingMatch = (m: {
    id: string;
    home_score: number | null;
    away_score: number | null;
    status: MatchStatus;
  }) => {
    setEditingMatchId(m.id);
    setEditHomeScore(String(m.home_score ?? 0));
    setEditAwayScore(String(m.away_score ?? 0));
    setEditMatchStatus(m.status);
    setEditingEventId(null);
    setRectifyEventType("goal");
    setRectifyEventPlayer("");
    setRectifyEventAssist("none");
    setRectifyEventMinute("");
  };

  const cancelEditingMatch = () => {
    setEditingMatchId(null);
    setEditingEventId(null);
  };

  const saveMatchRectification = async () => {
    if (!editingMatchId) return;
    const homeVal = Math.max(0, parseInt(editHomeScore || "0", 10) || 0);
    const awayVal = Math.max(0, parseInt(editAwayScore || "0", 10) || 0);

    const { error } = await supabase
      .from("matches")
      .update({
        home_score: homeVal,
        away_score: awayVal,
        status: editMatchStatus,
      })
      .eq("id", editingMatchId);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Scoreline & status saved!");
    queryClient.invalidateQueries({ queryKey: ["matches", competitionId] });
  };

  // ── Helpers for player labels & event badges ───────────────────────────
  const getPlayersForMatch = (matchObj?: {
    home_team_id: string | null;
    away_team_id: string | null;
  }) =>
    players?.filter(
      (p: PlayerWithTeam) =>
        matchObj &&
        (p.team_id === matchObj.home_team_id ||
          p.team_id === matchObj.away_team_id)
    ) ?? [];

  const getPlayerLabel = (playerId: string | null) => {
    if (!playerId) return "Unknown player";
    const found = players?.find((p: PlayerWithTeam) => p.id === playerId);
    return found
      ? `${found.name}${found.team?.name ? ` (${found.team.name})` : ""}`
      : "Unknown player";
  };

  const formatEventBadge = (type: EventType) => {
    switch (type) {
      case "goal":
        return "⚽ Goal";
      case "yellow_card":
        return "🟨 Yellow Card";
      case "red_card":
        return "🟥 Red Card";
      case "substitution":
        return "🔄 Sub";
      default:
        return type;
    }
  };

  // ── Add missed event inside Match Controls & Rectification ─────────────
  const recordRectifyEvent = async () => {
    if (!editingMatchId || !rectifyEventPlayer || !rectifyEventMinute) {
      toast.error("Select player and minute");
      return;
    }

    const { error } = await callRpc("record_match_event", {
      p_match_id: editingMatchId,
      p_event_type: rectifyEventType,
      p_player_id: rectifyEventPlayer,
      p_assist_player_id:
        rectifyEventType === "goal" &&
        rectifyEventAssist &&
        rectifyEventAssist !== "none"
          ? rectifyEventAssist
          : null,
      p_minute: parseInt(rectifyEventMinute, 10),
    });

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Event added to match!");
    setRectifyEventMinute("");
    setRectifyEventPlayer("");
    setRectifyEventAssist("none");
    await refreshMatchAndEvents(editingMatchId);
  };

  // ── Edit / Delete existing event inside Match Rectification ────────────
  const startEditingEvent = (ev: AdminMatchEvent) => {
    setEditingEventId(ev.id);
    setEditEventType(ev.event_type);
    setEditEventPlayer(ev.player_id ?? "");
    setEditEventAssist(ev.assist_player_id ?? "none");
    setEditEventMinute(String(ev.minute));
  };

  const cancelEditingEvent = () => {
    setEditingEventId(null);
    setEditEventPlayer("");
    setEditEventAssist("none");
    setEditEventMinute("");
  };

  const saveEventEdit = async (matchId: string | null) => {
    if (!editingEventId || !editEventPlayer || !editEventMinute) {
      toast.error("Fill in all event fields");
      return;
    }

    const { error } = await callRpc("update_match_event", {
      p_event_id: editingEventId,
      p_event_type: editEventType,
      p_player_id: editEventPlayer,
      p_assist_player_id:
        editEventType === "goal" && editEventAssist && editEventAssist !== "none"
          ? editEventAssist
          : null,
      p_minute: parseInt(editEventMinute, 10),
    });

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Event updated & score synced!");
    cancelEditingEvent();
    await refreshMatchAndEvents(matchId);
  };

  const handleDeleteEvent = async (ev: AdminMatchEvent) => {
    if (
      !window.confirm(
        "Delete this event? If it was a goal, the score will adjust automatically."
      )
    ) {
      return;
    }

    setDeletingEventId(ev.id);
    const { error } = await callRpc("delete_match_event", {
      p_event_id: ev.id,
    });
    setDeletingEventId(null);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Event deleted!");
    if (editingEventId === ev.id) cancelEditingEvent();
    await refreshMatchAndEvents(ev.match_id);
  };

  // ── Quick live event recording ─────────────────────────────────────────
  const selectedMatch = matches?.find((m) => m.id === eventMatch);
  const matchPlayers = getPlayersForMatch(selectedMatch);

  const recordEvent = async () => {
    if (!eventMatch || !eventPlayer || !eventMinute) {
      toast.error("Fill in all fields");
      return;
    }

    const { error } = await callRpc("record_match_event", {
      p_match_id: eventMatch,
      p_event_type: eventType,
      p_player_id: eventPlayer,
      p_assist_player_id:
        eventType === "goal" && eventAssist && eventAssist !== "none"
          ? eventAssist
          : null,
      p_minute: parseInt(eventMinute, 10),
    });

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Event recorded!");
    setEventMinute("");
    setEventPlayer("");
    setEventAssist("none");
    await refreshMatchAndEvents(eventMatch);
  };

  const liveMatches =
    matches?.filter(
      (m) => m.status === "live" || m.status === "paused"
    ) ?? [];
  const notStarted = matches?.filter((m) => m.status === "not_started") ?? [];
  const finishedMatches = matches?.filter((m) => m.status === "finished") ?? [];
  const previousCompetitions =
    allCompetitions?.filter((c) => c.id !== competitionId) ?? [];

  return (
    <div className="space-y-8 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Admin Panel</h1>
        <div className="flex items-center gap-2">
          {competition && (
            <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full font-semibold">
              {competition.name}
            </span>
          )}
          <Button size="sm" variant="outline" onClick={handleLogout}>
            Logout
          </Button>
        </div>
      </div>

      {/* ── Manage Competitions (CRUD) ────────────────────────────────── */}
      <Card className="p-4 space-y-3">
        <h2 className="font-semibold flex items-center gap-2">
          <Trophy className="h-4 w-4 text-primary" /> Manage Competitions
        </h2>

        <div className="space-y-2">
          {allCompetitions?.map((c) => (
            <div
              key={c.id}
              className="p-2 rounded-lg bg-secondary/50 space-y-2"
            >
              {editingCompId === c.id ? (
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

        {/* Import teams & players from an existing competition into the active one */}
        {competitionId && previousCompetitions.length > 0 && (
          <div className="pt-2 border-t space-y-2">
            <p className="text-xs text-muted-foreground">
              Copy teams &amp; players from an earlier competition into{" "}
              <span className="font-medium text-foreground">{competition?.name}</span>:
            </p>
            <div className="flex gap-2">
              <Select
                value={importSourceCompId}
                onValueChange={setImportSourceCompId}
              >
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Choose previous competition" />
                </SelectTrigger>
                <SelectContent>
                  {previousCompetitions.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} ({c.format})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant="secondary"
                onClick={handleImportRoster}
                disabled={!importSourceCompId || isImportingRoster}
              >
                <Copy className="h-3.5 w-3.5 mr-1" />
                {isImportingRoster ? "Copying..." : "Copy Roster"}
              </Button>
            </div>
          </div>
        )}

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
          {allCompetitions && allCompetitions.length > 0 && (
            <Select value={carryOverFromId} onValueChange={setCarryOverFromId}>
              <SelectTrigger>
                <SelectValue placeholder="Carry over teams & players?" />
              </SelectTrigger>
              <SelectContent>
                {competition && (
                  <SelectItem value="current">
                    Carry over teams &amp; players from {competition.name}
                  </SelectItem>
                )}
                <SelectItem value="none">Start with empty teams &amp; players</SelectItem>
                {previousCompetitions.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    Carry over from {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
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

        <Input
          type="datetime-local"
          value={matchDate}
          onChange={(e) => setMatchDate(e.target.value)}
        />

        <Select value={matchType} onValueChange={setMatchType}>
          <SelectTrigger>
            <SelectValue placeholder="Match type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="league">League</SelectItem>
            <SelectItem value="cup">Cup</SelectItem>
          </SelectContent>
        </Select>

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

      {/* ── Match Controls & Full Match Rectification (Scores, Goals, Assists & Cards) ── */}
      {matches && matches.length > 0 && (
        <Card className="p-4 space-y-3">
          <h2 className="font-semibold">Match Controls &amp; Rectification</h2>
          <p className="text-xs text-muted-foreground">
            Control live games, or click the pencil icon on any match to edit its scoreline, status, goalscorers, assists, or cards.
          </p>

          {[...liveMatches, ...notStarted, ...finishedMatches].map((m) => {
            const isEditingThisMatch = editingMatchId === m.id;
            const thisMatchPlayers = isEditingThisMatch ? getPlayersForMatch(m) : [];

            return (
              <div
                key={m.id}
                className="p-3 rounded-lg bg-secondary/50 space-y-3"
              >
                {isEditingThisMatch ? (
                  <div className="space-y-4">
                    {/* Header with Close button */}
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">
                        {m.home_team?.name ?? "Deleted Team"} vs{" "}
                        {m.away_team?.name ?? "Deleted Team"}
                      </p>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={cancelEditingMatch}
                        title="Close editor"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* 1. Scoreline & Status Rectification */}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground">
                        1. Scoreline &amp; Match Status
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <p className="text-[11px] text-muted-foreground mb-1 truncate">
                            {m.home_team?.name ?? "Home"}
                          </p>
                          <Input
                            type="number"
                            min={0}
                            value={editHomeScore}
                            onChange={(e) => setEditHomeScore(e.target.value)}
                          />
                        </div>
                        <div>
                          <p className="text-[11px] text-muted-foreground mb-1 truncate">
                            {m.away_team?.name ?? "Away"}
                          </p>
                          <Input
                            type="number"
                            min={0}
                            value={editAwayScore}
                            onChange={(e) => setEditAwayScore(e.target.value)}
                          />
                        </div>
                        <div>
                          <p className="text-[11px] text-muted-foreground mb-1">Status</p>
                          <Select
                            value={editMatchStatus}
                            onValueChange={(v) => setEditMatchStatus(v as MatchStatus)}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="not_started">Not Started</SelectItem>
                              <SelectItem value="live">Live</SelectItem>
                              <SelectItem value="paused">Paused</SelectItem>
                              <SelectItem value="finished">Finished</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        onClick={saveMatchRectification}
                        className="w-full"
                      >
                        <Check className="h-3 w-3 mr-1" /> Save Score &amp; Status
                      </Button>
                    </div>

                    {/* 2. Recorded Goals, Assists & Cards for THIS Match */}
                    <div className="pt-3 border-t space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground">
                        2. Goals, Assists &amp; Cards ({editingMatchEvents?.length ?? 0})
                      </p>

                      {(!editingMatchEvents || editingMatchEvents.length === 0) && (
                        <p className="text-xs text-muted-foreground">
                          No goals, cards, or subs recorded for this match yet.
                        </p>
                      )}

                      {editingMatchEvents?.map((ev) => (
                        <div
                          key={ev.id}
                          className="p-2 rounded bg-background/80 space-y-2"
                        >
                          {editingEventId === ev.id ? (
                            <div className="space-y-2">
                              <div className="grid grid-cols-2 gap-2">
                                <Select
                                  value={editEventType}
                                  onValueChange={(v) => setEditEventType(v as EventType)}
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
                                  type="number"
                                  placeholder="Minute"
                                  value={editEventMinute}
                                  onChange={(e) => setEditEventMinute(e.target.value)}
                                />
                              </div>

                              <Select
                                value={editEventPlayer}
                                onValueChange={setEditEventPlayer}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Player / Scorer" />
                                </SelectTrigger>
                                <SelectContent>
                                  {thisMatchPlayers.map((p: PlayerWithTeam) => (
                                    <SelectItem key={p.id} value={p.id}>
                                      {p.name} ({p.team?.name})
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>

                              {editEventType === "goal" && (
                                <Select
                                  value={editEventAssist}
                                  onValueChange={setEditEventAssist}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Assist (optional)" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="none">No Assist</SelectItem>
                                    {thisMatchPlayers.map((p: PlayerWithTeam) => (
                                      <SelectItem key={p.id} value={p.id}>
                                        {p.name} ({p.team?.name})
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              )}

                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  onClick={() => saveEventEdit(m.id)}
                                  className="flex-1"
                                >
                                  <Check className="h-3 w-3 mr-1" /> Save Event
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={cancelEditingEvent}
                                  className="flex-1"
                                >
                                  <X className="h-3 w-3 mr-1" /> Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-medium truncate">
                                  {ev.minute}&apos; · {formatEventBadge(ev.event_type)} —{" "}
                                  {getPlayerLabel(ev.player_id)}
                                </p>
                                {ev.assist_player_id && (
                                  <p className="text-[11px] text-muted-foreground truncate">
                                    Assist: {getPlayerLabel(ev.assist_player_id)}
                                  </p>
                                )}
                              </div>
                              <div className="flex gap-1 shrink-0">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => startEditingEvent(ev)}
                                  title="Edit scorer, assist, card or minute"
                                >
                                  <Pencil className="h-3 w-3" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleDeleteEvent(ev)}
                                  disabled={deletingEventId === ev.id}
                                  title="Delete event"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* 3. Add Missed Goal, Assist, or Card to THIS Match */}
                    <div className="pt-3 border-t space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground">
                        3. Add Missed Goal, Assist or Card
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <Select
                          value={rectifyEventType}
                          onValueChange={(v) => setRectifyEventType(v as EventType)}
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
                          type="number"
                          placeholder="Minute"
                          value={rectifyEventMinute}
                          onChange={(e) => setRectifyEventMinute(e.target.value)}
                        />
                      </div>

                      <Select
                        value={rectifyEventPlayer}
                        onValueChange={setRectifyEventPlayer}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Player / Scorer" />
                        </SelectTrigger>
                        <SelectContent>
                          {thisMatchPlayers.map((p: PlayerWithTeam) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name} ({p.team?.name})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      {rectifyEventType === "goal" && (
                        <Select
                          value={rectifyEventAssist}
                          onValueChange={setRectifyEventAssist}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Assist (optional)" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No Assist</SelectItem>
                            {thisMatchPlayers.map((p: PlayerWithTeam) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.name} ({p.team?.name})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}

                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={recordRectifyEvent}
                        className="w-full"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" /> Add to Match
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {m.home_team?.name ?? "Deleted Team"} {m.home_score ?? 0} –{" "}
                        {m.away_score ?? 0} {m.away_team?.name ?? "Deleted Team"}
                      </p>
                      <MatchStatusBadge status={m.status} />
                    </div>
                    <div className="flex gap-1 shrink-0">
                      {m.status === "not_started" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateMatchStatus(m.id, "live")}
                          title="Start match"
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
                            title="Pause match"
                          >
                            <Pause className="h-3 w-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateMatchStatus(m.id, "finished")}
                            title="End match"
                          >
                            <Square className="h-3 w-3" />
                          </Button>
                        </>
                      )}
                      {m.status === "paused" && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateMatchStatus(m.id, "live")}
                            title="Resume match"
                          >
                            <Play className="h-3 w-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateMatchStatus(m.id, "finished")}
                            title="End match"
                          >
                            <Square className="h-3 w-3" />
                          </Button>
                        </>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => startEditingMatch(m)}
                        title="Edit score, status, scorers, assists or cards"
                      >
                        <Pencil className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}

      {/* ── Quick Live Event Recording ─────────────────────────────────── */}
      <Card className="p-4 space-y-3">
        <h2 className="font-semibold flex items-center gap-2">
          <CircleDot className="h-4 w-4 text-primary" /> Record Live Event
        </h2>

        <Select value={eventMatch} onValueChange={setEventMatch}>
          <SelectTrigger>
            <SelectValue placeholder="Select live match" />
          </SelectTrigger>
          <SelectContent>
            {liveMatches.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.home_team?.name ?? "Deleted Team"} vs{" "}
                {m.away_team?.name ?? "Deleted Team"}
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