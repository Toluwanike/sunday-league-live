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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Plus,
  Play,
  Pause,
  Square,
  CircleDot,
  Shield,
  Users,
  Trophy,
  Pencil,
  Trash2,
  Check,
  X,
  Copy,
  LogOut,
} from "lucide-react";
import type {
  MatchStatus,
  EventType,
  PlayerWithTeam,
} from "@/lib/supabase-helpers";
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

// ── Admin Login Form ───────────────────────────────────────────────────────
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
      <div className="scoreboard-ticket rounded-lg w-full max-w-sm p-6 space-y-5">
        <div className="text-center space-y-1">
          <div className="w-10 h-10 rounded-md bg-primary text-primary-foreground flex items-center justify-center mx-auto mb-2">
            <Trophy className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-foreground">
            Admin Sign In
          </h1>
          <p className="text-sm text-muted-foreground">
            Talksport League matchday controls
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-semibold text-foreground mb-1"
            >
              Email
            </label>
            <Input
              id="admin-email"
              placeholder="admin@example.com"
              type="email"
              autoComplete="email"
              className="min-h-[44px]"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold text-foreground mb-1"
            >
              Password
            </label>
            <Input
              id="admin-password"
              placeholder="Password"
              type="password"
              autoComplete="current-password"
              className="min-h-[44px]"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleLogin()}
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          <Button
            onClick={handleLogin}
            className="w-full min-h-[44px] font-semibold"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign in"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Admin Page ─────────────────────────────────────────────────────────────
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

  // ── Team management state (Add, Rename, Delete) ──────────────────────────
  const [newTeamName, setNewTeamName] = useState("");
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [editTeamName, setEditTeamName] = useState("");
  const [isSavingTeam, setIsSavingTeam] = useState(false);
  const [deletingTeamId, setDeletingTeamId] = useState<string | null>(null);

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

  // ── Match creation & deletion state ──────────────────────────────────────
  const [homeTeam, setHomeTeam] = useState("");
  const [awayTeam, setAwayTeam] = useState("");
  const [matchDate, setMatchDate] = useState("");
  const [matchType, setMatchType] = useState("league");
  const [matchRound, setMatchRound] = useState("");
  const [matchLeg, setMatchLeg] = useState("");
  const [deletingMatchId, setDeletingMatchId] = useState<string | null>(null);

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
      <div
        className="flex items-center justify-center h-64"
        role="status"
        aria-label="Checking admin session"
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return <LoginForm />;
  }

  const handleLogout = async () => {
    await supabase.auth.signOut({ scope: "local" });
    setIsLoggedIn(false);
    toast.success("Signed out");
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
      queryClient.invalidateQueries({
        queryKey: ["match-events-rectify", matchToSync],
      });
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
    toast.success(`Imported ${teamsCount} clubs and ${playersCount} players`);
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
        toast.warning(
          `Competition started, but roster copy failed: ${copyError.message}`
        );
      } else {
        toast.success(
          `Started with ${copyStats?.teams_copied ?? 0} clubs and ${
            copyStats?.players_copied ?? 0
          } players carried over`
        );
      }
    } else {
      toast.success("New competition started");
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
    toast.success("Competition updated");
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
      `Delete "${name}" and all its clubs, players, matches and events? This cannot be undone.`
    );
    if (confirmed) deleteCompetition(id);
  };

  // ── Team management (Add, Rename & Delete) ─────────────────────────────
  const addTeam = async () => {
    if (!newTeamName.trim()) return;
    if (!competitionId) {
      toast.error("Start an active competition before adding clubs");
      return;
    }
    const { error } = await supabase.from("teams").insert({
      name: newTeamName.trim(),
      competition_id: competitionId,
    });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Club added");
      setNewTeamName("");
      queryClient.invalidateQueries({ queryKey: ["teams", competitionId] });
    }
  };

  const startEditingTeam = (id: string, name: string) => {
    setEditingTeamId(id);
    setEditTeamName(name);
  };

  const cancelEditingTeam = () => {
    setEditingTeamId(null);
    setEditTeamName("");
  };

  const saveTeamEdit = async () => {
    if (!editingTeamId || !editTeamName.trim()) return;
    setIsSavingTeam(true);
    try {
      const { data, error } = await supabase
        .from("teams")
        .update({ name: editTeamName.trim() })
        .eq("id", editingTeamId)
        .select("id, name");

      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error(
          "Club was not updated — verify you are signed in and RLS update policies are active."
        );
      }

      toast.success("Club name updated");
      cancelEditingTeam();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["teams", competitionId] }),
        queryClient.invalidateQueries({ queryKey: ["players", competitionId] }),
        queryClient.invalidateQueries({ queryKey: ["matches", competitionId] }),
        queryClient.invalidateQueries({ queryKey: ["active-competition"] }),
        queryClient.invalidateQueries({ queryKey: ["all-competitions"] }),
      ]);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to update club name";
      toast.error(message);
    } finally {
      setIsSavingTeam(false);
    }
  };

  const deleteTeam = async (id: string) => {
    setDeletingTeamId(id);
    try {
      const { error: unassignError } = await supabase
        .from("players")
        .update({ team_id: null })
        .eq("team_id", id);

      if (
        unassignError &&
        !unassignError.message.toLowerCase().includes("null")
      ) {
        throw unassignError;
      }

      const { data, error } = await supabase
        .from("teams")
        .delete()
        .eq("id", id)
        .select("id");

      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error(
          "Club could not be deleted — check Supabase foreign key constraints or admin permissions."
        );
      }

      toast.success("Club removed");
      if (editingTeamId === id) cancelEditingTeam();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["teams", competitionId] }),
        queryClient.invalidateQueries({ queryKey: ["players", competitionId] }),
        queryClient.invalidateQueries({ queryKey: ["matches", competitionId] }),
        queryClient.invalidateQueries({ queryKey: ["active-competition"] }),
        queryClient.invalidateQueries({ queryKey: ["all-competitions"] }),
      ]);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to remove club";
      toast.error(message);
    } finally {
      setDeletingTeamId(null);
    }
  };

  const confirmDeleteTeam = (id: string, name: string) => {
    if (
      window.confirm(
        `Remove "${name}"? Players on this club will be unassigned and past match scores will remain.`
      )
    ) {
      deleteTeam(id);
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
      toast.success("Player added");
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
    toast.success("Player updated");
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
    if (window.confirm(`Remove ${name}? This cannot be undone.`)) {
      deletePlayer(id);
    }
  };

  // ── Match creation, deletion & rectification ───────────────────────────
  const createMatch = async () => {
    if (!homeTeam || !awayTeam || homeTeam === awayTeam) {
      toast.error("Select two different clubs");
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
      toast.success("Fixture created");
      setHomeTeam("");
      setAwayTeam("");
      setMatchDate("");
      setMatchRound("");
      setMatchLeg("");
      queryClient.invalidateQueries({ queryKey: ["matches", competitionId] });
    }
  };

  const deleteMatch = async (id: string) => {
    setDeletingMatchId(id);
    try {
      // Remove any child events or lineups first so foreign keys never block deletion
      const { error: eventsError } = await supabase
        .from("match_events")
        .delete()
        .eq("match_id", id);
      if (eventsError) throw eventsError;

      const { error: lineupsError } = await supabase
        .from("match_lineups")
        .delete()
        .eq("match_id", id);
      if (lineupsError) throw lineupsError;

      const { data, error } = await supabase
        .from("matches")
        .delete()
        .eq("id", id)
        .select("id");

      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error(
          "Fixture could not be deleted — verify you are signed in and Supabase delete policies are active."
        );
      }

      toast.success("Fixture deleted");
      if (editingMatchId === id) cancelEditingMatch();
      if (eventMatch === id) setEventMatch("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["matches", competitionId] }),
        queryClient.invalidateQueries({ queryKey: ["all-events", competitionId] }),
        queryClient.invalidateQueries({ queryKey: ["match-events"] }),
        queryClient.invalidateQueries({ queryKey: ["match-lineups"] }),
      ]);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to delete fixture";
      toast.error(message);
    } finally {
      setDeletingMatchId(null);
    }
  };

  const confirmDeleteMatch = (m: {
    id: string;
    status: MatchStatus;
    home_team?: { name: string } | null;
    away_team?: { name: string } | null;
  }) => {
    const label = `${m.home_team?.name ?? "Deleted Team"} vs ${
      m.away_team?.name ?? "Deleted Team"
    }`;
    const extraWarning =
      m.status === "finished"
        ? " This match is already finished and removing it will recalculate league standings and stats."
        : m.status === "live" || m.status === "paused"
        ? " This match is currently in play."
        : "";

    if (
      window.confirm(
        `Delete fixture "${label}"?${extraWarning} This cannot be undone.`
      )
    ) {
      deleteMatch(m.id);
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

    toast.success("Scoreline and status saved");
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

  const formatEventLabel = (type: EventType) => {
    switch (type) {
      case "goal":
        return "Goal";
      case "yellow_card":
        return "Yellow card";
      case "red_card":
        return "Red card";
      case "substitution":
        return "Substitution";
      default:
        return type;
    }
  };

  const formatFixtureMeta = (m: {
    match_date: string;
    match_type?: string | null;
    round?: string | null;
    leg?: number | null;
  }) => {
    const datePart = new Date(m.match_date).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    if (m.match_type === "cup") {
      const roundLabel =
        m.round === "playoff"
          ? "Cup Playoff"
          : m.round === "semi_final"
          ? `Cup Semi-Final${m.leg ? ` Leg ${m.leg}` : ""}`
          : m.round === "final"
          ? "Cup Final"
          : "Cup";
      return `${roundLabel} · ${datePart}`;
    }
    return `League · ${datePart}`;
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

    toast.success("Event added to match");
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

    toast.success("Event updated and score synced");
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

    toast.success("Event deleted");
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

    toast.success("Event recorded");
    setEventMinute("");
    setEventPlayer("");
    setEventAssist("none");
    await refreshMatchAndEvents(eventMatch);
  };

  const liveMatches =
    matches?.filter((m) => m.status === "live" || m.status === "paused") ?? [];
  const notStarted = matches?.filter((m) => m.status === "not_started") ?? [];
  const finishedMatches = matches?.filter((m) => m.status === "finished") ?? [];
  const previousCompetitions =
    allCompetitions?.filter((c) => c.id !== competitionId) ?? [];

  return (
    <div className="space-y-8 max-w-2xl mx-auto">
      {/* ── Masthead ────────────────────────────────────────────────────── */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Admin Controls
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {competition
              ? `Managing ${competition.name} (${competition.format})`
              : "Manage seasons, clubs, rosters, fixtures and match events"}
          </p>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={handleLogout}
          className="min-h-[44px] px-4 gap-2"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </Button>
      </header>

      {/* ── Manage Competitions ─────────────────────────────────────────── */}
      <section className="scoreboard-ticket rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Trophy className="h-5 w-5 text-foreground" aria-hidden="true" />
            Manage competitions
          </h2>
          <span className="text-xs font-semibold tabular-nums text-muted-foreground">
            {allCompetitions?.length ?? 0} total
          </span>
        </div>

        <div className="space-y-2">
          {allCompetitions?.map((c) => (
            <div
              key={c.id}
              className="p-3 rounded-md bg-secondary/60 space-y-2"
            >
              {editingCompId === c.id ? (
                <div className="space-y-2">
                  <Input
                    value={editCompName}
                    onChange={(e) => setEditCompName(e.target.value)}
                    placeholder="Competition name"
                    className="min-h-[44px]"
                  />
                  <Select
                    value={editCompFormat}
                    onValueChange={setEditCompFormat}
                  >
                    <SelectTrigger className="min-h-[44px]">
                      <SelectValue placeholder="Format" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5-a-side">5-a-side</SelectItem>
                      <SelectItem value="8-a-side">8-a-side</SelectItem>
                      <SelectItem value="11-a-side">11-a-side</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={saveCompetitionEdit}
                      className="flex-1 min-h-[44px]"
                    >
                      <Check className="h-4 w-4 mr-1" /> Save
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={cancelEditingCompetition}
                      className="flex-1 min-h-[44px]"
                    >
                      <X className="h-4 w-4 mr-1" /> Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {c.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {c.format} ({c.status})
                    </p>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        startEditingCompetition(c.id, c.name, c.format)
                      }
                      aria-label={`Edit ${c.name}`}
                      className="min-h-[44px] min-w-[44px]"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => confirmDeleteCompetition(c.id, c.name)}
                      disabled={deletingCompId === c.id}
                      aria-label={`Delete ${c.name}`}
                      className="min-h-[44px] min-w-[44px]"
                    >
                      <Trash2 className="h-4 w-4" />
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

        {/* Copy clubs & players from an earlier edition */}
        {competitionId && previousCompetitions.length > 0 && (
          <div className="pt-3 border-t border-border space-y-2">
            <p className="text-xs text-muted-foreground">
              Copy clubs and players from an earlier season into{" "}
              <strong className="font-semibold text-foreground">
                {competition?.name}
              </strong>
              :
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <Select
                value={importSourceCompId}
                onValueChange={setImportSourceCompId}
              >
                <SelectTrigger className="flex-1 min-h-[44px]">
                  <SelectValue placeholder="Choose previous season" />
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
                className="min-h-[44px] px-4"
              >
                <Copy className="h-4 w-4 mr-1.5" />
                {isImportingRoster ? "Copying..." : "Copy roster"}
              </Button>
            </div>
          </div>
        )}

        {/* Start a new competition */}
        <div className="pt-3 border-t border-border space-y-2">
          <p className="text-xs text-muted-foreground">
            Starting a new competition archives the current active season.
          </p>
          <Input
            placeholder="Season name (e.g. Season 2)"
            className="min-h-[44px]"
            value={newCompName}
            onChange={(e) => setNewCompName(e.target.value)}
          />
          <Select value={newCompFormat} onValueChange={setNewCompFormat}>
            <SelectTrigger className="min-h-[44px]">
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
              <SelectTrigger className="min-h-[44px]">
                <SelectValue placeholder="Carry over clubs and players?" />
              </SelectTrigger>
              <SelectContent>
                {competition && (
                  <SelectItem value="current">
                    Carry over clubs and players from {competition.name}
                  </SelectItem>
                )}
                <SelectItem value="none">
                  Start with empty clubs and players
                </SelectItem>
                {previousCompetitions.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    Carry over from {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button
            onClick={startNewCompetition}
            className="w-full min-h-[44px] font-semibold"
          >
            <Plus className="h-4 w-4 mr-1.5" /> Start new competition
          </Button>
        </div>
      </section>

      {/* ── Manage Teams (Add, Rename & Delete) ─────────────────────────── */}
      <section className="scoreboard-ticket rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Shield className="h-5 w-5 text-foreground" aria-hidden="true" />
            Manage clubs
          </h2>
          <span className="text-xs font-semibold tabular-nums text-muted-foreground">
            {teams?.length ?? 0} {teams?.length === 1 ? "club" : "clubs"}
          </span>
        </div>

        {teams && teams.length > 0 && (
          <div className="space-y-2">
            {teams.map((t) => (
              <div
                key={t.id}
                className="p-3 rounded-md bg-secondary/60 space-y-2"
              >
                {editingTeamId === t.id ? (
                  <div className="space-y-2">
                    <Input
                      value={editTeamName}
                      onChange={(e) => setEditTeamName(e.target.value)}
                      placeholder="Club name"
                      className="min-h-[44px]"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveTeamEdit();
                        if (e.key === "Escape") cancelEditingTeam();
                      }}
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={saveTeamEdit}
                        disabled={isSavingTeam}
                        className="flex-1 min-h-[44px]"
                      >
                        <Check className="h-4 w-4 mr-1" />
                        {isSavingTeam ? "Saving..." : "Save name"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={cancelEditingTeam}
                        disabled={isSavingTeam}
                        className="flex-1 min-h-[44px]"
                      >
                        <X className="h-4 w-4 mr-1" /> Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {t.name}
                    </p>
                    <div className="flex gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => startEditingTeam(t.id, t.name)}
                        aria-label={`Rename ${t.name}`}
                        title="Rename club"
                        className="min-h-[44px] min-w-[44px]"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => confirmDeleteTeam(t.id, t.name)}
                        disabled={deletingTeamId === t.id}
                        aria-label={`Delete ${t.name}`}
                        title="Remove club"
                        className="min-h-[44px] min-w-[44px]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <Input
            placeholder="New club name"
            className="min-h-[44px]"
            value={newTeamName}
            onChange={(e) => setNewTeamName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTeam()}
          />
          <Button
            onClick={addTeam}
            className="min-h-[44px] px-4 shrink-0 font-semibold"
          >
            <Plus className="h-4 w-4 mr-1" /> Add club
          </Button>
        </div>
      </section>

      {/* ── Add Player ─────────────────────────────────────────────────── */}
      <section className="scoreboard-ticket rounded-lg p-5 space-y-4">
        <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
          <Users className="h-5 w-5 text-foreground" aria-hidden="true" />
          Add player
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Input
            placeholder="Player name"
            className="min-h-[44px]"
            value={newPlayerName}
            onChange={(e) => setNewPlayerName(e.target.value)}
          />
          <Select value={newPlayerTeam} onValueChange={setNewPlayerTeam}>
            <SelectTrigger className="min-h-[44px]">
              <SelectValue placeholder="Club" />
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
            placeholder="Shirt number"
            type="number"
            className="min-h-[44px]"
            value={newPlayerNumber}
            onChange={(e) => setNewPlayerNumber(e.target.value)}
          />
          <Input
            placeholder="Position (optional)"
            className="min-h-[44px]"
            value={newPlayerPosition}
            onChange={(e) => setNewPlayerPosition(e.target.value)}
          />
        </div>
        <Button onClick={addPlayer} className="w-full min-h-[44px] font-semibold">
          <Plus className="h-4 w-4 mr-1.5" /> Add player
        </Button>
      </section>

      {/* ── Manage Players ─────────────────────────────────────────────── */}
      {players && players.length > 0 && (
        <section className="scoreboard-ticket rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
              <Users className="h-5 w-5 text-foreground" aria-hidden="true" />
              Manage players
            </h2>
            <span className="text-xs font-semibold tabular-nums text-muted-foreground">
              {players.length} registered
            </span>
          </div>

          <div className="space-y-2">
            {players.map((p: PlayerWithTeam) => (
              <div
                key={p.id}
                className="p-3 rounded-md bg-secondary/60 space-y-2"
              >
                {editingPlayerId === p.id ? (
                  <div className="space-y-2">
                    <Input
                      value={editPlayerName}
                      onChange={(e) => setEditPlayerName(e.target.value)}
                      placeholder="Player name"
                      className="min-h-[44px]"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <Select
                        value={editPlayerTeam}
                        onValueChange={setEditPlayerTeam}
                      >
                        <SelectTrigger className="min-h-[44px]">
                          <SelectValue placeholder="Club" />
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
                        placeholder="Shirt #"
                        className="min-h-[44px]"
                        value={editPlayerNumber}
                        onChange={(e) => setEditPlayerNumber(e.target.value)}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={savePlayerEdit}
                        className="flex-1 min-h-[44px]"
                      >
                        <Check className="h-4 w-4 mr-1" /> Save
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={cancelEditingPlayer}
                        className="flex-1 min-h-[44px]"
                      >
                        <X className="h-4 w-4 mr-1" /> Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {p.name}{" "}
                        {p.jersey_number ? `#${p.jersey_number}` : ""}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {p.team?.name ?? "Unassigned"}
                      </p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => startEditingPlayer(p)}
                        aria-label={`Edit ${p.name}`}
                        className="min-h-[44px] min-w-[44px]"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => confirmDeletePlayer(p.id, p.name)}
                        disabled={deletingPlayerId === p.id}
                        aria-label={`Remove ${p.name}`}
                        className="min-h-[44px] min-w-[44px]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Create Match ───────────────────────────────────────────────── */}
      <section className="scoreboard-ticket rounded-lg p-5 space-y-4">
        <h2 className="text-xl font-bold text-foreground">Schedule fixture</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Select value={homeTeam} onValueChange={setHomeTeam}>
            <SelectTrigger className="min-h-[44px]">
              <SelectValue placeholder="Home club" />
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
            <SelectTrigger className="min-h-[44px]">
              <SelectValue placeholder="Away club" />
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
          className="min-h-[44px]"
          value={matchDate}
          onChange={(e) => setMatchDate(e.target.value)}
        />

        <Select value={matchType} onValueChange={setMatchType}>
          <SelectTrigger className="min-h-[44px]">
            <SelectValue placeholder="Competition stage" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="league">League</SelectItem>
            <SelectItem value="cup">Cup</SelectItem>
          </SelectContent>
        </Select>

        {matchType === "cup" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Select value={matchRound} onValueChange={setMatchRound}>
              <SelectTrigger className="min-h-[44px]">
                <SelectValue placeholder="Round" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="playoff">Qualification Playoff</SelectItem>
                <SelectItem value="semi_final">Semi-Final</SelectItem>
                <SelectItem value="final">Final</SelectItem>
              </SelectContent>
            </Select>
            {matchRound === "semi_final" && (
              <Select value={matchLeg} onValueChange={setMatchLeg}>
                <SelectTrigger className="min-h-[44px]">
                  <SelectValue placeholder="Leg (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Leg 1 (or single leg)</SelectItem>
                  <SelectItem value="2">Leg 2</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>
        )}

        <Button
          onClick={createMatch}
          className="w-full min-h-[44px] font-semibold"
        >
          Create fixture
        </Button>
      </section>

      {/* ── Match Controls & Full Match Rectification ──────────────────── */}
      {matches && matches.length > 0 && (
        <section className="scoreboard-ticket rounded-lg p-5 space-y-4">
          <div>
            <h2 className="text-xl font-bold text-foreground">
              Match controls &amp; rectification
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Start or end live fixtures, edit scorelines and events, or delete duplicate and mistaken fixtures.
            </p>
          </div>

          {[...liveMatches, ...notStarted, ...finishedMatches].map((m) => {
            const isEditingThisMatch = editingMatchId === m.id;
            const thisMatchPlayers = isEditingThisMatch
              ? getPlayersForMatch(m)
              : [];

            return (
              <div
                key={m.id}
                className="p-3.5 rounded-md bg-secondary/60 space-y-3"
              >
                {isEditingThisMatch ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-foreground">
                          {m.home_team?.name ?? "Deleted Team"} vs{" "}
                          {m.away_team?.name ?? "Deleted Team"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatFixtureMeta(m)}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={cancelEditingMatch}
                        aria-label="Close match editor"
                        className="min-h-[44px] min-w-[44px]"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* 1. Scoreline & Status Rectification */}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground">
                        1. Scoreline and match status
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <p className="text-xs text-muted-foreground mb-1 truncate">
                            {m.home_team?.name ?? "Home"}
                          </p>
                          <Input
                            type="number"
                            min={0}
                            className="min-h-[44px]"
                            value={editHomeScore}
                            onChange={(e) => setEditHomeScore(e.target.value)}
                          />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-1 truncate">
                            {m.away_team?.name ?? "Away"}
                          </p>
                          <Input
                            type="number"
                            min={0}
                            className="min-h-[44px]"
                            value={editAwayScore}
                            onChange={(e) => setEditAwayScore(e.target.value)}
                          />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">
                            Status
                          </p>
                          <Select
                            value={editMatchStatus}
                            onValueChange={(v) =>
                              setEditMatchStatus(v as MatchStatus)
                            }
                          >
                            <SelectTrigger className="min-h-[44px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="not_started">
                                Scheduled
                              </SelectItem>
                              <SelectItem value="live">Live</SelectItem>
                              <SelectItem value="paused">Paused</SelectItem>
                              <SelectItem value="finished">Full-time</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        onClick={saveMatchRectification}
                        className="w-full min-h-[44px] font-semibold"
                      >
                        <Check className="h-4 w-4 mr-1.5" /> Save score and status
                      </Button>
                    </div>

                    {/* 2. Recorded Goals, Assists & Cards for THIS Match */}
                    <div className="pt-3 border-t border-border space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground">
                        2. Goals, assists and cards (
                        {editingMatchEvents?.length ?? 0})
                      </p>

                      {(!editingMatchEvents ||
                        editingMatchEvents.length === 0) && (
                        <p className="text-xs text-muted-foreground">
                          No goals, cards, or substitutions recorded yet.
                        </p>
                      )}

                      {editingMatchEvents?.map((ev) => (
                        <div
                          key={ev.id}
                          className="p-2.5 rounded bg-card border border-border space-y-2"
                        >
                          {editingEventId === ev.id ? (
                            <div className="space-y-2">
                              <div className="grid grid-cols-2 gap-2">
                                <Select
                                  value={editEventType}
                                  onValueChange={(v) =>
                                    setEditEventType(v as EventType)
                                  }
                                >
                                  <SelectTrigger className="min-h-[44px]">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="goal">Goal</SelectItem>
                                    <SelectItem value="yellow_card">
                                      Yellow card
                                    </SelectItem>
                                    <SelectItem value="red_card">
                                      Red card
                                    </SelectItem>
                                    <SelectItem value="substitution">
                                      Substitution
                                    </SelectItem>
                                  </SelectContent>
                                </Select>
                                <Input
                                  type="number"
                                  placeholder="Minute"
                                  className="min-h-[44px]"
                                  value={editEventMinute}
                                  onChange={(e) =>
                                    setEditEventMinute(e.target.value)
                                  }
                                />
                              </div>

                              <Select
                                value={editEventPlayer}
                                onValueChange={setEditEventPlayer}
                              >
                                <SelectTrigger className="min-h-[44px]">
                                  <SelectValue placeholder="Player or scorer" />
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
                                  <SelectTrigger className="min-h-[44px]">
                                    <SelectValue placeholder="Assist (optional)" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="none">
                                      No assist
                                    </SelectItem>
                                    {thisMatchPlayers.map(
                                      (p: PlayerWithTeam) => (
                                        <SelectItem key={p.id} value={p.id}>
                                          {p.name} ({p.team?.name})
                                        </SelectItem>
                                      )
                                    )}
                                  </SelectContent>
                                </Select>
                              )}

                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  onClick={() => saveEventEdit(m.id)}
                                  className="flex-1 min-h-[44px]"
                                >
                                  <Check className="h-4 w-4 mr-1" /> Save event
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={cancelEditingEvent}
                                  className="flex-1 min-h-[44px]"
                                >
                                  <X className="h-4 w-4 mr-1" /> Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-foreground truncate">
                                  {ev.minute}&apos; —{" "}
                                  {formatEventLabel(ev.event_type)}:{" "}
                                  {getPlayerLabel(ev.player_id)}
                                </p>
                                {ev.assist_player_id && (
                                  <p className="text-xs text-muted-foreground truncate">
                                    Assist: {getPlayerLabel(ev.assist_player_id)}
                                  </p>
                                )}
                              </div>
                              <div className="flex gap-1.5 shrink-0">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => startEditingEvent(ev)}
                                  aria-label="Edit event"
                                  className="min-h-[44px] min-w-[44px]"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleDeleteEvent(ev)}
                                  disabled={deletingEventId === ev.id}
                                  aria-label="Delete event"
                                  className="min-h-[44px] min-w-[44px]"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* 3. Add Missed Goal, Assist, or Card to THIS Match */}
                    <div className="pt-3 border-t border-border space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground">
                        3. Add missed goal, assist or card
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <Select
                          value={rectifyEventType}
                          onValueChange={(v) =>
                            setRectifyEventType(v as EventType)
                          }
                        >
                          <SelectTrigger className="min-h-[44px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="goal">Goal</SelectItem>
                            <SelectItem value="yellow_card">
                              Yellow card
                            </SelectItem>
                            <SelectItem value="red_card">Red card</SelectItem>
                            <SelectItem value="substitution">
                              Substitution
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <Input
                          type="number"
                          placeholder="Minute"
                          className="min-h-[44px]"
                          value={rectifyEventMinute}
                          onChange={(e) =>
                            setRectifyEventMinute(e.target.value)
                          }
                        />
                      </div>

                      <Select
                        value={rectifyEventPlayer}
                        onValueChange={setRectifyEventPlayer}
                      >
                        <SelectTrigger className="min-h-[44px]">
                          <SelectValue placeholder="Player or scorer" />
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
                          <SelectTrigger className="min-h-[44px]">
                            <SelectValue placeholder="Assist (optional)" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No assist</SelectItem>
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
                        className="w-full min-h-[44px] font-semibold"
                      >
                        <Plus className="h-4 w-4 mr-1.5" /> Add to match
                      </Button>
                    </div>

                    {/* 4. Remove Duplicate / Mistaken Fixture */}
                    <div className="pt-3 border-t border-border">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => confirmDeleteMatch(m)}
                        disabled={deletingMatchId === m.id}
                        className="w-full min-h-[44px] font-semibold text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4 mr-1.5" />
                        {deletingMatchId === m.id
                          ? "Deleting fixture..."
                          : "Delete this fixture"}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-foreground truncate tabular-nums">
                        {m.home_team?.name ?? "Deleted Team"}{" "}
                        {m.home_score ?? 0} – {m.away_score ?? 0}{" "}
                        {m.away_team?.name ?? "Deleted Team"}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <MatchStatusBadge status={m.status} />
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {formatFixtureMeta(m)}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      {m.status === "not_started" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateMatchStatus(m.id, "live")}
                          aria-label="Start match"
                          className="min-h-[44px] min-w-[44px]"
                        >
                          <Play className="h-4 w-4" />
                        </Button>
                      )}
                      {m.status === "live" && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateMatchStatus(m.id, "paused")}
                            aria-label="Pause match"
                            className="min-h-[44px] min-w-[44px]"
                          >
                            <Pause className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateMatchStatus(m.id, "finished")}
                            aria-label="End match"
                            className="min-h-[44px] min-w-[44px]"
                          >
                            <Square className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                      {m.status === "paused" && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateMatchStatus(m.id, "live")}
                            aria-label="Resume match"
                            className="min-h-[44px] min-w-[44px]"
                          >
                            <Play className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateMatchStatus(m.id, "finished")}
                            aria-label="End match"
                            className="min-h-[44px] min-w-[44px]"
                          >
                            <Square className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => startEditingMatch(m)}
                        aria-label="Edit match score and events"
                        title="Edit score, status, scorers, assists or cards"
                        className="min-h-[44px] min-w-[44px]"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => confirmDeleteMatch(m)}
                        disabled={deletingMatchId === m.id}
                        aria-label="Delete fixture"
                        title="Delete fixture"
                        className="min-h-[44px] min-w-[44px]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* ── Quick Live Event Recording ─────────────────────────────────── */}
      <section className="scoreboard-ticket rounded-lg p-5 space-y-4">
        <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
          <CircleDot className="h-5 w-5 text-foreground" aria-hidden="true" />
          Record live event
        </h2>

        <Select value={eventMatch} onValueChange={setEventMatch}>
          <SelectTrigger className="min-h-[44px]">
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
            <SelectTrigger className="min-h-[44px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="goal">Goal</SelectItem>
              <SelectItem value="yellow_card">Yellow card</SelectItem>
              <SelectItem value="red_card">Red card</SelectItem>
              <SelectItem value="substitution">Substitution</SelectItem>
            </SelectContent>
          </Select>
          <Input
            placeholder="Minute"
            type="number"
            className="min-h-[44px]"
            value={eventMinute}
            onChange={(e) => setEventMinute(e.target.value)}
          />
        </div>

        <Select value={eventPlayer} onValueChange={setEventPlayer}>
          <SelectTrigger className="min-h-[44px]">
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
            <SelectTrigger className="min-h-[44px]">
              <SelectValue placeholder="Assist (optional)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No assist</SelectItem>
              {matchPlayers.map((p: PlayerWithTeam) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Button
          onClick={recordEvent}
          className="w-full min-h-[44px] font-semibold"
        >
          Record event
        </Button>
      </section>
    </div>
  );
}