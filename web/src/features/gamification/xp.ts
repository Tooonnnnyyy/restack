/**
 * [INPUT]: depends on entities from @/data/entities, XP_RULES from ./rules, deriveGamification/diffGamification from ./derive
 * [OUTPUT]: provides awardXp, getGamification, markRestDay, XP_EVENT, todayKey, addDaysKey, dayWindowOf
 * [POS]: write path of web/src/features/gamification, replacing the PULSE server functions in xpClient-C0F9aygx.js.
 *        Facts go to xp_events (one row per action + source, enforced by a unique index); levels, streaks and
 *        achievements are derived by ./derive. Every award broadcasts XP_EVENT so the layout can toast it.
 *        Minified exports: a=nextAchievement(derive) i=todayKey n=awardXp o=getGamification r=addDaysKey s=markRestDay t=XP_EVENT
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { entities } from "@/data/entities";
import { XP_RULES, type XpAction } from "./rules";
import { deriveGamification, diffGamification, type Gamification } from "./derive";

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
  const [events, restDays] = await Promise.all([entities.XpEvent.list("-created_date", 2000), entities.RestDay.list("-day", 400)]);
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

/** Awards XP once per (action, sourceId). Never throws: a failed award must not break the action that earned it. */
export async function awardXp(
  action: XpAction,
  { sourceId, note, minutes, at }: { sourceId?: string | null; note?: string | null; minutes?: number | null; at?: Date } = {},
): Promise<AwardResult | null> {
  try {
    const rule = XP_RULES[action];
    if (!rule) throw new Error(`Unknown XP action ${action}`);
    const when = at ?? new Date();
    const today = todayKey(when);
    const before = await getGamification(today);
    if (sourceId) {
      const already = await entities.XpEvent.filter({ action, source_id: sourceId }, { limit: 1 });
      if (already.length) return { awards: [], levelUp: null, unlocked: [] };
    }
    const xp = rule.xp(minutes ?? null);
    await entities.XpEvent.create({
      action,
      source_id: sourceId ?? null,
      xp,
      note: note ?? null,
      minutes: minutes ?? null,
      day: today,
      day_window: dayWindowOf(when),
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

/** A rest day keeps the streak alive without study. */
export async function markRestDay(day: string = todayKey()) {
  const existing = await entities.RestDay.filter({ day }, { limit: 1 });
  if (!existing.length) await entities.RestDay.create({ day });
  return getGamification(day);
}
