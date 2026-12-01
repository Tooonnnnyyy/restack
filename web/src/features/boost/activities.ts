/**
 * [INPUT]: depends on ./catalog and ActivitySession from @/data/types
 * [OUTPUT]: provides inferFatigueStyles, suggestBoostActivities, summarizeActivityHistory, historyByKey,
 *           and re-exports FATIGUE_STYLES, BOOST_CATEGORIES, BOOST_ACTIVITIES and their types
 * [POS]: recommendation and history math of web/src/features/boost, ported 1:1 from boost-Bpi4ll7_.js
 *        (minified exports: a=historyByKey i=summarizeActivityHistory n=BOOST_CATEGORIES o=inferFatigueStyles
 *        r=FATIGUE_STYLES s=suggestBoostActivities t=BOOST_ACTIVITIES); used by Dashboard and Boost pages.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { ActivitySession } from "@/data/types";
import {
  BOOST_ACTIVITIES,
  BOOST_CATEGORIES,
  FATIGUE_STYLES,
  type BoostActivity,
  type BoostCategory,
  type FatigueStyle,
} from "./catalog";

export {
  BOOST_ACTIVITIES,
  BOOST_CATEGORIES,
  FATIGUE_STYLES,
  type BoostActivity,
  type BoostCategory,
  type FatigueStyle,
};

/* ---------------------------------------------------------------- types --- */
export type ActivitySessionLike = Pick<
  ActivitySession,
  "activity_id" | "activity_name" | "started_at" | "completed_at" | "minutes_elapsed" | "energy_before" | "energy_after" | "status"
> & {
  /** Present in original PULSE ActivitySession schema; omitted in current web/src/data/types.ts. */
  category?: string | null;
  /** Present in original PULSE ActivitySession schema; falls back to minutes_elapsed when absent. */
  duration_minutes?: number | null;
};

export interface ActivityHistorySummary {
  key: string;
  name: string;
  category: string | undefined;
  count: number;
  before: number;
  after: number;
  delta: number;
  minutes: number;
  lastAt: string;
}

export interface SuggestBoostOptions {
  energy?: number;
  focus?: number;
  availableMinutes?: number;
  styles?: FatigueStyle[];
  history?: Record<string, ActivityHistorySummary>;
  extra?: BoostActivity[];
  limit?: number;
}

export interface SuggestedBoostActivity extends BoostActivity {
  fits: boolean;
  match: number;
  personal: number;
  past: ActivityHistorySummary | undefined;
  score: number;
  reason: string;
}

/* ------------------------------------------------------------ inference --- */
export function inferFatigueStyles({
  energy = 3,
  focus = 3,
}: {
  energy?: number;
  focus?: number;
} = {}): FatigueStyle[] {
  const styles: FatigueStyle[] = [];
  if (focus <= 2 && energy >= 3) styles.push("mental");
  if (energy <= 2 && focus <= 2) styles.push("sleepy");
  if (energy <= 2 && focus >= 4) styles.push("physical");
  if (energy <= 2) styles.push("motivation");
  return styles.length ? [...new Set(styles)] : ["mental"];
}

/* -------------------------------------------------------------- ranking --- */
function buildReason(
  activity: Omit<SuggestedBoostActivity, "reason">,
  { availableMinutes, styles }: { availableMinutes: number; styles: FatigueStyle[] },
): string {
  const parts: string[] = [];
  if (styles.length) parts.push(`you said ${FATIGUE_STYLES[styles[0]].toLowerCase()}`);
  parts.push(`it takes about ${activity.minutes} minutes and fits the ${availableMinutes} you have`);
  if (activity.past && activity.past.count >= 2) {
    parts.push(
      `in your own ${activity.past.count} logs you rated energy ${activity.past.before.toFixed(1)} → ${activity.past.after.toFixed(1)}`,
    );
  }
  return `${parts.join(", ")}.`;
}

export function suggestBoostActivities({
  energy = 3,
  focus = 3,
  availableMinutes = 60,
  styles = [],
  history = {},
  extra = [],
  limit = 3,
}: SuggestBoostOptions = {}): SuggestedBoostActivity[] {
  const activeStyles = styles.length ? styles : inferFatigueStyles({ energy, focus });
  return [...BOOST_ACTIVITIES, ...extra]
    .map((activity) => {
      const fits = activity.minutes <= Math.max(5, availableMinutes);
      const match = activity.styles.filter((style) => activeStyles.includes(style)).length;
      const past = history[activity.key];
      const personal = past?.delta ?? 0;
      const score =
        (fits ? 0 : -100) + match * 3 + personal * 1.5 + (activity.minutes <= availableMinutes / 2 ? 0.5 : 0);
      return { ...activity, fits, match, personal, past, score };
    })
    .filter((item) => item.fits && item.match > 0)
    .sort((a, b) => b.score - a.score || a.minutes - b.minutes)
    .slice(0, limit)
    .map((item) => ({ ...item, reason: buildReason(item, { availableMinutes, styles: activeStyles }) }));
}

/* -------------------------------------------------------------- history --- */
export function summarizeActivityHistory(sessions: ActivitySessionLike[] = []): ActivityHistorySummary[] {
  const byKey = new Map<string, Omit<ActivityHistorySummary, "delta">>();
  for (const session of sessions) {
    if (session.status !== "completed" || typeof session.energy_after !== "number") continue;
    const key = session.activity_id || session.activity_name;
    if (!key) continue;
    const catalogMatch = BOOST_ACTIVITIES.find((item) => item.key === key);
    const acc = byKey.get(key) ?? {
      key,
      name: session.activity_name || catalogMatch?.name || key,
      category: session.category ?? catalogMatch?.category,
      count: 0,
      before: 0,
      after: 0,
      minutes: 0,
      lastAt: session.completed_at || session.started_at,
    };
    acc.count += 1;
    acc.before += session.energy_before ?? 0;
    acc.after += session.energy_after ?? 0;
    acc.minutes += session.duration_minutes ?? session.minutes_elapsed ?? 0;
    acc.lastAt = session.completed_at || acc.lastAt;
    byKey.set(key, acc);
  }
  return [...byKey.values()]
    .map((acc) => ({
      ...acc,
      before: acc.before / acc.count,
      after: acc.after / acc.count,
      delta: acc.after / acc.count - acc.before / acc.count,
      minutes: Math.round(acc.minutes / acc.count),
    }))
    .sort((a, b) => b.count - a.count || b.delta - a.delta);
}

export const historyByKey = (stats: ActivityHistorySummary[] = []): Record<string, ActivityHistorySummary> =>
  Object.fromEntries(stats.map((row) => [row.key, row]));
