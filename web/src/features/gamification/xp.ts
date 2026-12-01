/**
 * [INPUT]: depends on entities from @/data/entities, XP_RULES from ./rules, deriveGamification/diffGamification from ./derive
 * [OUTPUT]: provides awardXp, getGamification, markRestDay, syncGamification, nextAchievement, XP_EVENT, todayKey,
 *           addDaysKey, dayWindowOf
 * [POS]: write path of web/src/features/gamification, replacing the PULSE server functions in xpClient-C0F9aygx.js.
 *        Facts go to xp_events (one row per action + source, and one check-in per day window); levels, streaks and
 *        achievements are derived by ./derive. Every award broadcasts XP_EVENT so the layout can toast it.
 *        Minified exports: a=nextAchievement c=syncGamification i=todayKey n=awardXp o=getGamification r=addDaysKey
 *        s=markRestDay t=XP_EVENT
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { entities, type Writable } from "@/data/entities";
import type { XpEvent } from "@/data/types";
import { XP_RULES, type XpAction } from "./rules";
import { deriveGamification, diffGamification, nextAchievement, type Gamification } from "./derive";

export { nextAchievement };

export const XP_EVENT = "pulse:xp";

export const todayKey = (value: Date = new Date()) =>
  `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;

export function addDaysKey(key: string, days: number) {
  const d = new Date(`${key}T12:00:00`);
  d.setDate(d.getDate() + days);
  return todayKey(d);
}

export function dayWindowOf(value: Date = new Date()) {
  const h = value.getHours();
  if (h >= 6 && h < 11) return "morning";
  if (h >= 11 && h < 14) return "midday";
  if (h >= 14 && h < 18) return "afternoon";
  if (h >= 18 && h < 23) return "evening";
  return "night";
}

export interface XpBroadcast {
  kind: "xp" | "level" | "unlock";
  label: string;
  xp?: number;
  description?: string;
}

async function loadFacts() {
  const [events, restDays] = await Promise.all([
    entities.XpEvent.list("-created_date", 2000),
    entities.RestDay.list("-day", 400),
  ]);
  return { events, restDays };
}

export async function getGamification(today: string = todayKey()): Promise<Gamification> {
  const { events, restDays } = await loadFacts();
  return deriveGamification(events, restDays, today);
}

function broadcast(detail: XpBroadcast) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(XP_EVENT, { detail }));
}

export interface AwardResult {
  awards: { action: XpAction; xp: number; label: string }[];
  levelUp: { level: number; name: string } | null;
  unlocked: { key: string; label: string; description: string }[];
}

/** Awards XP once per (action, sourceId) and once per check-in day window. Never throws. */
export async function awardXp(
  action: XpAction,
  { sourceId, note, minutes, at }: { sourceId?: string | null; note?: string | null; minutes?: number | null; at?: Date } = {},
): Promise<AwardResult | null> {
  try {
    const rule = XP_RULES[action];
    if (!rule) throw new Error(`Unknown XP action ${action}`);
    const when = at ?? new Date();
    const today = todayKey(when);
    const window = dayWindowOf(when);
    const before = await getGamification(today);

    if (sourceId) {
      const already = await entities.XpEvent.filter({ action, source_id: sourceId }, { limit: 1 });
      if (already.length) return { awards: [], levelUp: null, unlocked: [] };
    }
    if (action === "checkin") {
      const sameWindow = await entities.XpEvent.filter({ action: "checkin", day: today, day_window: window }, { limit: 1 });
      if (sameWindow.length) return { awards: [], levelUp: null, unlocked: [] };
    }

    const xp = rule.xp(minutes ?? null);
    await entities.XpEvent.create({
      action,
      source_id: sourceId ?? null,
      xp,
      note: note ?? null,
      minutes: minutes ?? null,
      day: today,
      day_window: window,
    });
    const after = await getGamification(today);
    const result: AwardResult = { awards: [{ action, xp, label: rule.label }], ...diffGamification(before, after) };
    broadcast({ kind: "xp", xp, label: rule.label });
    if (result.levelUp) broadcast({ kind: "level", label: `Level ${result.levelUp.level} · ${result.levelUp.name}` });
    for (const u of result.unlocked) broadcast({ kind: "unlock", label: u.label, description: u.description });
    return result;
  } catch (error) {
    console.error("XP award failed", error);
    return null;
  }
}

export interface RestDayResult {
  ok: boolean;
  message: string;
  gamification: Gamification;
}

/** A planned rest day keeps the streak alive without study (up to 2 per week). */
export async function markRestDay(day: string = todayKey()): Promise<RestDayResult> {
  const current = await getGamification(day);
  if (current.todayCompleted > 0) {
    return {
      ok: false,
      message: "Today already counts from completed work — save your rest day for another time.",
      gamification: current,
    };
  }
  const existing = await entities.RestDay.filter({ day }, { limit: 1 });
  if (existing.length) {
    return { ok: false, message: "Today is already marked as a planned rest day.", gamification: current };
  }
  if (current.week.restDaysLeft <= 0) {
    return { ok: false, message: "You've used both planned rest days for this week.", gamification: current };
  }
  await entities.RestDay.create({ day });
  const gamification = await getGamification(day);
  return { ok: true, message: "Planned rest day saved — your streak is protected.", gamification };
}

function parseDate(value: string | null | undefined, fallbackDay: string): Date {
  if (value) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date(`${fallbackDay}T12:00:00`);
}

/**
 * Replaces `c` in xpClient-C0F9aygx.js: idempotently backfills XP events from completed tasks,
 * check-ins and feedback (for example after loading demo data) without firing live XP toasts.
 */
export async function syncGamification(today: string = todayKey()): Promise<Gamification> {
  const [events, doneTasks, checkIns, feedbacks] = await Promise.all([
    entities.XpEvent.list("-created_date", 2000),
    entities.AcademicTask.filter({ status: "done" }, { limit: 500 }),
    entities.EnergyCheckIn.list("-recorded_at", 500),
    entities.TaskFeedback.list("-recorded_at", 500),
  ]);

  const seenSource = new Set<string>();
  const seenCheckinWindow = new Set<string>();
  for (const event of events) {
    if (event.source_id) seenSource.add(`${event.action}:${event.source_id}`);
    if (event.action === "checkin" && event.day_window) seenCheckinWindow.add(`${event.day}:${event.day_window}`);
  }

  const missing: Writable<XpEvent>[] = [];

  for (const task of doneTasks) {
    const action: XpAction = task.parent_task_id ? "subtask_complete" : "task_complete";
    const key = `${action}:${task.id}`;
    if (seenSource.has(key)) continue;
    const when = parseDate(task.completed_at || task.updated_date || task.created_date, today);
    missing.push({
      action,
      source_id: task.id,
      xp: XP_RULES[action].xp(task.duration_minutes ?? null),
      note: task.title || null,
      minutes: task.duration_minutes ?? null,
      day: todayKey(when),
      day_window: dayWindowOf(when),
    });
    seenSource.add(key);
  }

  for (const checkIn of checkIns) {
    const when = parseDate(checkIn.recorded_at || checkIn.created_date, today);
    const day = todayKey(when);
    const window = dayWindowOf(when);
    if (seenSource.has(`checkin:${checkIn.id}`) || seenCheckinWindow.has(`${day}:${window}`)) continue;
    missing.push({
      action: "checkin",
      source_id: checkIn.id,
      xp: XP_RULES.checkin.xp(null),
      note: null,
      minutes: null,
      day,
      day_window: window,
    });
    seenSource.add(`checkin:${checkIn.id}`);
    seenCheckinWindow.add(`${day}:${window}`);
  }

  for (const fb of feedbacks) {
    const when = parseDate(fb.recorded_at || fb.created_date, today);
    const day = todayKey(when);
    const window = dayWindowOf(when);
    if (!seenSource.has(`feedback:${fb.id}`) && !seenSource.has(`feedback_logged:${fb.id}`)) {
      missing.push({
        action: "feedback",
        source_id: fb.id,
        xp: XP_RULES.feedback.xp(null),
        note: fb.task_title || null,
        minutes: fb.minutes_spent ?? null,
        day,
        day_window: window,
      });
      seenSource.add(`feedback:${fb.id}`);
    }
    if (fb.completed !== false && !seenSource.has(`session_complete:${fb.id}`)) {
      missing.push({
        action: "session_complete",
        source_id: fb.id,
        xp: XP_RULES.session_complete.xp(fb.minutes_spent ?? null),
        note: fb.task_title || null,
        minutes: fb.minutes_spent ?? null,
        day,
        day_window: window,
      });
      seenSource.add(`session_complete:${fb.id}`);
    }
  }

  if (missing.length) {
    try {
      await entities.XpEvent.bulkCreate(missing);
    } catch {
      // Fallback per-row if a unique index races across tabs.
      for (const row of missing) {
        try {
          await entities.XpEvent.create(row);
        } catch {
          // Ignore duplicate race.
        }
      }
    }
  }

  return getGamification(today);
}
