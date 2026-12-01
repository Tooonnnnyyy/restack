/**
 * [INPUT]: depends on react, @tanstack/react-router, lucide-react, sonner, useAuth from @/data/auth, cn from @/lib/utils, MobileSheet, and XpToastListener
 * [OUTPUT]: provides AppShell and AuthedLayout — the signed-in shell (desktop sidebar, mobile header/nav, XP toasts) with auth guard
 * [POS]: root authenticated layout of web/src/components/layout, ported from _authed-_xE5hFjA.js; wraps every signed-in route in router.tsx
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useState, type ReactNode } from "react";
import { Link, Navigate, Outlet, useLocation } from "@tanstack/react-router";
import {
  Award,
  BatteryCharging,
  CalendarDays,
  Gauge,
  HeartPulse,
  LayoutDashboard,
  Link2,
  ListChecks,
  LogOut,
  Menu,
  MessagesSquare,
  Sun,
  TrendingUp,
  Wind,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/data/auth";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "./MobileSheet";
import { XpToastListener } from "./XpToastListener";

interface NavItem {
  to: string;
  label: string;
  short: string;
  icon: LucideIcon;
  mobile?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Dashboard", short: "Home", icon: LayoutDashboard, mobile: true },
  { to: "/schedule", label: "My Schedule", short: "Schedule", icon: CalendarDays },
  { to: "/tasks", label: "Tasks", short: "Tasks", icon: ListChecks, mobile: true },
  { to: "/companion", label: "PULSE Companion", short: "Companion", icon: MessagesSquare, mobile: true },
  { to: "/boost", label: "Boost My Energy", short: "Boost", icon: Sun, mobile: true },
  { to: "/workload", label: "Workload", short: "Load", icon: Gauge },
  { to: "/energy", label: "Energy", short: "Energy", icon: BatteryCharging },
  { to: "/achievements", label: "Achievements", short: "Awards", icon: Award },
  { to: "/insights", label: "Insights", short: "Insights", icon: TrendingUp },
  { to: "/breathe", label: "Breathe", short: "Breathe", icon: Wind },
  { to: "/connections", label: "Connections", short: "Connections", icon: Link2 },
  { to: "/health", label: "Body data", short: "Body data", icon: HeartPulse },
];

const MOBILE_NAV_ITEMS = NAV_ITEMS.filter((item) => item.mobile);

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { user, signOut } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);

  const isActive = (to: string) => (to === "/" ? pathname === "/" : pathname.startsWith(to));
  const displayName = user?.full_name || user?.email || "Guest";

  async function handleSignOut() {
    try {
      await signOut();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to sign out");
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[228px] flex-col overflow-y-auto border-r border-border bg-card/70 px-4 py-6 md:flex">
        <Link to="/" className="px-2 font-display text-xl font-extrabold tracking-[0.22em] text-primary">
          PULSE
        </Link>
        <p className="mt-1 px-2 text-xs text-muted-foreground">Study with the energy you have.</p>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = isActive(to);
            return (
              <Link
                key={to}
                to={to}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "bg-lavender-tint text-primary" : "text-muted-foreground hover:bg-surface hover:text-primary",
                )}
              >
                <Icon className={cn("h-[18px] w-[18px]", active ? "text-lavender" : "text-muted-foreground")} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 rounded-2xl bg-surface/70 p-3">
          <p className="truncate text-sm font-medium text-primary">{displayName}</p>
          {user?.email && <p className="truncate text-xs text-muted-foreground">{user.email}</p>}
          <Link
            to="/pro"
            className="mt-2 flex items-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            Upgrade · $3/mo
          </Link>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="mt-3 flex items-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-background/90 px-5 py-3 backdrop-blur md:hidden">
        <span className="font-display text-lg font-extrabold tracking-[0.2em] text-primary">PULSE</span>
        <div className="flex items-center gap-2">
          <Link
            to="/tasks"
            className="rounded-full bg-lavender-tint px-3 py-1.5 text-xs font-semibold text-primary"
          >
            + Task
          </Link>
          <div className="grid h-9 w-9 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {displayName.slice(0, 1).toUpperCase()}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-4 pb-28 pt-5 sm:px-6 md:ml-[228px] md:px-8 md:pb-12 md:pt-8">
        {children}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="flex items-stretch justify-between">
          {MOBILE_NAV_ITEMS.map(({ to, label, short, icon: Icon }) => {
            const active = isActive(to);
            return (
              <Link
                key={to}
                to={to}
                aria-label={label}
                className={cn(
                  "flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <span className={cn("rounded-lg px-1.5 py-1", active && "bg-lavender-tint")}>
                  <Icon className={cn("h-5 w-5", active ? "text-lavender" : "text-muted-foreground")} />
                </span>
                <span className="whitespace-nowrap">{short || label}</span>
              </Link>
            );
          })}

          <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="All pages"
                className="flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-muted-foreground"
              >
                <span className="rounded-lg px-1.5 py-1">
                  <Menu className="h-5 w-5" />
                </span>
                <span>More</span>
              </button>
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-[24px]">
              <SheetTitle className="font-display text-lg font-bold text-primary">All pages</SheetTitle>
              <SheetDescription className="sr-only">Navigate to any PULSE page</SheetDescription>
              <div className="mt-4 grid grid-cols-2 gap-2 pb-6">
                {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive(to) ? "bg-lavender-tint text-primary" : "bg-surface/70 text-muted-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" /> {label}
                  </Link>
                ))}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>

      <XpToastListener />
    </div>
  );
}

export function AuthedLayout() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" search={{ returnTo: location.href }} />;
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
