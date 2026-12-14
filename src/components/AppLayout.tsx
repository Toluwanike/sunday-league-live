import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Trophy,
  Calendar,
  Users,
  Shield,
  LogIn,
  LogOut,
  LayoutDashboard,
  Star,
  History,
} from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

const navItems = [
  { to: "/", label: "Home", icon: LayoutDashboard },
  { to: "/matches", label: "Matches", icon: Calendar },
  { to: "/standings", label: "Table", icon: Trophy },
  { to: "/cup", label: "Cup", icon: Star },
  { to: "/stats", label: "Stats", icon: Users },
  { to: "/teams", label: "Clubs", icon: Shield },
  { to: "/history", label: "History", icon: History },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setIsLoggedIn(!!data.session);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(!!session);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut({ scope: "local" });
    setIsLoggedIn(false);
    navigate("/");
  };

  const isRouteActive = (to: string) => {
    if (to === "/") return location.pathname === "/";
    if (to === "/matches") {
      return location.pathname === "/matches" || location.pathname.startsWith("/match/");
    }
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* ── Top Navigation Bar ───────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 border-b border-border bg-card">
        <div className="container flex h-14 items-center justify-between gap-3">
          {/* Masthead Brand Link */}
          <Link
            to="/"
            className="flex items-center gap-2.5 min-h-[44px] pr-2 rounded-md shrink-0"
          >
            <span
              className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground"
              aria-hidden="true"
            >
              <Trophy className="h-4 w-4" />
            </span>
            <span className="font-display text-xl font-extrabold tracking-tight text-foreground">
              Talksport League
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const active = isRouteActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-md text-sm font-semibold transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                  }`}
                >
                  <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Admin Controls */}
          <div className="flex items-center gap-1 shrink-0">
            {isLoggedIn ? (
              <>
                <Link
                  to="/admin"
                  aria-current={location.pathname === "/admin" ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-md text-sm font-semibold transition-colors ${
                    location.pathname === "/admin"
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-foreground hover:bg-secondary/80"
                  }`}
                >
                  Admin
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                  aria-label="Log out"
                  title="Log out"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <Link
                to="/admin"
                aria-current={location.pathname === "/admin" ? "page" : undefined}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              >
                <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Admin</span>
              </Link>
            )}
          </div>
        </div>

        {/* Mobile Labeled Navigation Strip (390px-safe, 44px tap targets) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-border bg-card overflow-x-auto"
        >
          <div className="container flex items-center gap-1 py-1">
            {navItems.map((item) => {
              const active = isRouteActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                  }`}
                >
                  <item.icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      {/* ── Main Content ─────────────────────────────────────────────────── */}
      <main className="container flex-1 py-6 sm:py-8">{children}</main>

      {/* ── Matchday Programme Footer ────────────────────────────────────── */}
      <footer className="border-t border-border bg-card mt-12">
        <div className="container py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted-foreground">
          <div>
            <p className="font-semibold text-foreground">Talksport League</p>
            <p className="mt-0.5">Official matchday scores, standings and player records.</p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/standings" className="min-h-[44px] inline-flex items-center hover:text-foreground">
              Standings
            </Link>
            <Link to="/matches" className="min-h-[44px] inline-flex items-center hover:text-foreground">
              Fixtures
            </Link>
            <Link to="/history" className="min-h-[44px] inline-flex items-center hover:text-foreground">
              Past Seasons
            </Link>
            <Link to="/admin" className="min-h-[44px] inline-flex items-center hover:text-foreground">
              Admin Panel
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}