/**
 * [INPUT]: depends on @tanstack/react-router, AuthedLayout and every page in ./routes
 * [OUTPUT]: provides router (code-based route tree, basepath = Vite BASE_URL) and its type registration
 * [POS]: navigation root of web/src. Route ids match the PULSE Base44 app (/, /schedule, /tasks, ...); new system pages
 *        (/connections, /health, /pro) sit under the same signed-in layout.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { createRootRoute, createRoute, createRouter, Outlet } from "@tanstack/react-router";
import { AuthedLayout } from "@/components/layout/AppShell";
import { LoginPage } from "@/routes/login";
import { RegisterPage } from "@/routes/register";
import { ForgotPasswordPage } from "@/routes/forgot-password";
import { ResetPasswordPage } from "@/routes/reset-password";
import { DashboardPage } from "@/routes/dashboard";
import { SchedulePage } from "@/routes/schedule";
import { TasksPage } from "@/routes/tasks";
import { CompanionPage } from "@/routes/companion";
import { BoostPage } from "@/routes/boost";
import { WorkloadPage } from "@/routes/workload";
import { EnergyPage } from "@/routes/energy";
import { EnergyProfilePage } from "@/routes/energy-profile";
import { AchievementsPage } from "@/routes/achievements";
import { InsightsPage } from "@/routes/insights";
import { ConnectionsPage } from "@/routes/connections";
import { HealthPage } from "@/routes/health";
import { ProPage } from "@/routes/pro";
import { BreathePage } from "@/routes/breathe";
import { ImportPage } from "@/routes/import";

type ReturnToSearch = { returnTo?: string };
const validateReturnTo = (search: Record<string, unknown>): ReturnToSearch => ({
  returnTo: typeof search.returnTo === "string" ? search.returnTo : undefined,
});

const rootRoute = createRootRoute({ component: Outlet });

const publicRoutes = [
  createRoute({ getParentRoute: () => rootRoute, path: "/login", component: LoginPage, validateSearch: validateReturnTo }),
  createRoute({ getParentRoute: () => rootRoute, path: "/register", component: RegisterPage, validateSearch: validateReturnTo }),
  createRoute({ getParentRoute: () => rootRoute, path: "/forgot-password", component: ForgotPasswordPage }),
  createRoute({ getParentRoute: () => rootRoute, path: "/reset-password", component: ResetPasswordPage }),
];

const authedRoute = createRoute({ getParentRoute: () => rootRoute, id: "_authed", component: AuthedLayout });

const appRoutes = [
  createRoute({ getParentRoute: () => authedRoute, path: "/", component: DashboardPage }),
  createRoute({ getParentRoute: () => authedRoute, path: "/schedule", component: SchedulePage }),
  createRoute({ getParentRoute: () => authedRoute, path: "/tasks", component: TasksPage }),
  createRoute({ getParentRoute: () => authedRoute, path: "/companion", component: CompanionPage }),
  createRoute({ getParentRoute: () => authedRoute, path: "/boost", component: BoostPage }),
  createRoute({ getParentRoute: () => authedRoute, path: "/workload", component: WorkloadPage }),
  createRoute({ getParentRoute: () => authedRoute, path: "/energy", component: EnergyPage }),
  createRoute({ getParentRoute: () => authedRoute, path: "/energy-profile", component: EnergyProfilePage }),
  createRoute({ getParentRoute: () => authedRoute, path: "/achievements", component: AchievementsPage }),
  createRoute({ getParentRoute: () => authedRoute, path: "/insights", component: InsightsPage }),
  createRoute({ getParentRoute: () => authedRoute, path: "/connections", component: ConnectionsPage }),
  createRoute({ getParentRoute: () => authedRoute, path: "/health", component: HealthPage }),
  createRoute({ getParentRoute: () => authedRoute, path: "/pro", component: ProPage }),
  createRoute({ getParentRoute: () => authedRoute, path: "/breathe", component: BreathePage }),
  createRoute({ getParentRoute: () => authedRoute, path: "/import", component: ImportPage }),
];

const routeTree = rootRoute.addChildren([...publicRoutes, authedRoute.addChildren(appRoutes)]);

export const router = createRouter({
  routeTree,
  basepath: import.meta.env.BASE_URL,
  defaultPreload: "intent",
  scrollRestoration: true,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
