/**
 * [INPUT]: depends on XpEvent and RestDay row types
 * [OUTPUT]: provides deriveGamification (facts -> level, streak, week, achievements, recent), diffGamification, nextAchievement,
 *           LEVELS and the Gamification type
 * [POS]: pure read model of web/src/features/gamification. No I/O: xp.ts loads the facts and calls this.
 *        Streak rule (Gentler Streak style): a day counts when it has XP or is a rest day; up to 2 rest days per week.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { RestDay, XpEvent } from "@/data/types";

export const LEVELS = [
  { level: 1, name: "Getting Started", min: 0 },
  { level: 2, name: "Finding Your Rhythm", min: 150 },
  { level: 3, name: "Steady Learner", min: 400 },
  { level: 4, name: "Deep Focus", min: 800 },
  { level: 5, name: "Energy Architect", min: 1400 },
  { level: 6, name: "PULSE Master", min: 2200 },
];

export const WEEKLY_TARGET = 5;
export const REST_DAYS_PER_WEEK = 2;

export interface LevelState {
  level: number;
  name: string;
  min: number;
  next: number | null;
  nextName: string | null;
  toNext: number;
  progress: number;
}

export interface StreakState {
  current: number;
  longest: number;
  countedToday: boolean;
}

export interface WeekDay {
  day: string;
  active: boolean;
  rest: boolean;
  today: boolean;
}

export interface WeekState {
  days: WeekDay[];
  activeDays: number;
  target: number;
  restDaysUsed: number;
  restDaysLeft: number;
}

export interface Achievement {
  key: string;
  label: string;
  description: string;
  category: "consistency" | "focus" | "energy" | "growth";
  current: number;
  target: number;
  percent: number;
  unlocked: boolean;
}

export interface Gamification {
  xp: number;
  level: LevelState;
  streak: StreakState;
  week: WeekState;
  achievements: Achievement[];
  recent: XpEvent[];
}

const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const shiftKey = (key: string, days: number) => {
  const d = new Date(`${key}T12:00:00`);
  d.setDate(d.getDate() + days);
  return keyOf(d);
};
const mondayOf = (key: string) => {
  const d = new Date(`${key}T12:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return keyOf(d);
};

export function levelFor(xp: number): LevelState {
  let index = 0;
  for (let i = 0; i < LEVELS.length; i += 1) if (xp >= LEVELS[i].min) index = i;
  const current = LEVELS[index];
  const next = LEVELS[index + 1] ?? null;
  return {
    level: current.level,
    name: current.name,
    min: current.min,
    next: next?.min ?? null,
    nextName: next?.name ?? null,
    toNext: next ? next.min - xp : 0,
    progress: next ? (xp - current.min) / (next.min - current.min) : 1,
  };
}

function streakFor(activeDays: Set<string>, restDays: Set<string>, today: string): StreakState {
  const counts = (key: string) => activeDays.has(key) || restDays.has(key);
  const countedToday = counts(today);
  let cursor = countedToday ? today : shiftKey(today, -1);
  let current = 0;
  while (counts(cursor)) {
    current += 1;
    cursor = shiftKey(cursor, -1);
  }
  const all = [...new Set([...activeDays, ...restDays])].sort();
  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const key of all) {
    run = previous && shiftKey(previous, 1) === key ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = key;
  }
  return { current, longest: Math.max(longest, current), countedToday };
}

function count(events: XpEvent[], action: string) {
  return events.filter((e) => e.action === action).length;
}

function achievement(
  key: string,
  label: string,
  description: string,
  category: Achievement["category"],
  current: number,
  target: number,
): Achievement {
  const clamped = Math.min(current, target);
  return { key, label, description, category, current: clamped, target, percent: Math.round((clamped / target) * 100), unlocked: current >= target };
}

export function deriveGamification(events: XpEvent[] = [], restDays: RestDay[] = [], today: string = keyOf(new Date())): Gamification {
  const xp = events.reduce((sum, e) => sum + (e.xp || 0), 0);
  const activeDays = new Set(events.map((e) => e.day));
  const restSet = new Set(restDays.map((r) => r.day));
  const streak = streakFor(activeDays, restSet, today);

  const monday = mondayOf(today);
  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => {
    const day = shiftKey(monday, i);
    return { day, active: activeDays.has(day), rest: restSet.has(day), today: day === today };
  });
  const restDaysUsed = days.filter((d) => d.rest).length;

  const morningCheckIns = events.filter((e) => e.action === "checkin" && e.day_window === "morning").length;
  const focusMinutes = events
    .filter((e) => e.action === "task_complete" || e.action === "subtask_complete")
    .reduce((sum, e) => sum + (e.minutes || 0), 0);

  const achievements: Achievement[] = [
    achievement("first_checkin", "First check-in", "Log how your energy feels for the first time.", "energy", count(events, "checkin"), 1),
    achievement("checkin_10", "Body listener", "Log 10 energy check-ins.", "energy", count(events, "checkin"), 10),
    achievement("morning_5", "Early read", "Check in during the morning window 5 times.", "energy", morningCheckIns, 5),
    achievement("first_task", "First win", "Finish your first task.", "focus", count(events, "task_complete"), 1),
    achievement("tasks_10", "Momentum", "Finish 10 tasks.", "focus", count(events, "task_complete"), 10),
    achievement("focus_300", "Deep diver", "Finish 5 hours of planned study.", "focus", focusMinutes, 300),
    achievement("streak_3", "Three in a row", "Keep a 3-day streak.", "consistency", streak.longest, 3),
    achievement("streak_7", "Full week", "Keep a 7-day streak.", "consistency", streak.longest, 7),
    achievement("boost_3", "Recharger", "Finish 3 energy boost sessions.", "growth", count(events, "session_complete"), 3),
    achievement("feedback_5", "Self-scientist", "Log how 5 study sessions went.", "growth", count(events, "feedback_logged"), 5),
  ];

  return {
    xp,
    level: levelFor(xp),
    streak,
    week: { days, activeDays: days.filter((d) => d.active).length, target: WEEKLY_TARGET, restDaysUsed, restDaysLeft: Math.max(0, REST_DAYS_PER_WEEK - restDaysUsed) },
    achievements,
    recent: [...events].sort((a, b) => (a.created_date < b.created_date ? 1 : -1)).slice(0, 8),
  };
}

export function diffGamification(before: Gamification, after: Gamification) {
  const levelUp = after.level.level > before.level.level ? { level: after.level.level, name: after.level.name } : null;
  const wasUnlocked = new Set(before.achievements.filter((a) => a.unlocked).map((a) => a.key));
  const unlocked = after.achievements
    .filter((a) => a.unlocked && !wasUnlocked.has(a.key))
    .map((a) => ({ key: a.key, label: a.label, description: a.description }));
  return { levelUp, unlocked };
}

/** The locked achievement closest to unlocking. */
export const nextAchievement = (achievements: Achievement[] = []) =>
  achievements.filter((a) => !a.unlocked).sort((a, b) => b.percent - a.percent)[0] ?? null;
