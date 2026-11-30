/**
 * [INPUT]: depends on useAuth from @/data/auth and Outlet/Navigate from @tanstack/react-router
 * [OUTPUT]: provides AuthedLayout — the signed-in shell (sidebar + mobile nav) around every app page
 * [POS]: placeholder of web/src/components/layout; the port of _authed-_xE5hFjA.js replaces the body, keeping the guard
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { Navigate, Outlet, useLocation } from "@tanstack/react-router";
import { useAuth } from "@/data/auth";

export function AuthedLayout() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Loading…</div>;
  if (!user) return <Navigate to="/login" search={{ returnTo: location.href }} />;
  return (
    <div className="min-h-screen bg-background">
      <Outlet />
    </div>
  );
}
