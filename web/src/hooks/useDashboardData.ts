/**
 * [INPUT]: depends on loadDashboard from @/features/pulse/store
 * [OUTPUT]: provides useDashboardData() -> DashboardData & { loading, refresh }
 * [POS]: shared page-data hook of web/src/hooks, ported from useDashboardData-CjpbLKJ2.js; dashboard, companion and
 *        schedule read today's profile, tasks, events, predictions and check-ins through it.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useCallback, useEffect, useState } from "react";
import { loadDashboard, type DashboardData } from "@/features/pulse/store";

const EMPTY: DashboardData & { loading: boolean } = {
  loading: true,
  profile: null,
  tasks: [],
  events: [],
  tomorrowEvents: [],
  predictions: [],
  checkIns: [],
  todayCheckIns: [],
  checkIn: null,
  isDemo: false,
};

export function useDashboardData() {
  const [state, setState] = useState(EMPTY);

  const refresh = useCallback(async () => {
    try {
      const data = await loadDashboard();
      setState({ ...data, loading: false });
    } catch (error) {
      console.error(error);
      setState((s) => ({ ...s, loading: false }));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...state, refresh };
}
