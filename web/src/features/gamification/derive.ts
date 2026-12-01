/**
 * [INPUT]: depends on XpEvent and RestDay from @/data/types and xpLabelFor from ./rules
 * [OUTPUT]: provides deriveGamification, diffGamification, levelFor, nextAchievement, LEVELS, WEEKLY_TARGET,
 *           REST_DAYS_PER_WEEK, and Gamification types
 * [POS]: pure read model of web/src/features/gamification, matching achievements-C38N6Y5M.js and _authed-CUAgltxX.js.
 *        No I/O: xp.ts loads facts from entities and calls this. A day counts when at least one planned task or step
 *        is completed; planned rest days bridge the streak without adding to it (up to 2 per week).
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { RestDay, XpEvent } from "@/data/types";
import { xpLabelFor } from "./rules";

/* ---------------------------------------------------------------- constants --- */
export interface LevelDef {
  level: number;
  name: string;
  min: number;
}

export const LEVELS: readonly LevelDef[] = [
  { level: 1, name: "Getting Started", min: 0 },
  { level: 2, name: "Building Momentum", min: 150 },
  { level: 3, name: "Steady Learner", min: 400 },
  { level: 4, name: "Deep Focus", min: 800 },
  { level: 5, name: "Energy Architect", min: 1400 },
  { level: 6, name: "PULSE Master", min: 2200 },
];

export const WEEKLY_TARGET = 5;
export const REST_DAYS_PER_WEEK = 2;

/* -------------------------------------------------------------------- types --- */
export interface LevelState {
  current: LevelDef;
  next: LevelDef | null;
  into: number;
  span: number;
  remaining: number;
  percent: number;
}

export interface StreakState {
  current: number;
  longest: number;
  countedToday: boolean;
}

export interface ActivityDay {
  day: string;
  tasks_completed: number;
  rest_day: boolean;
}

export interface WeekState {
  days: ActivityDay[];
  completed: number;
  target: number;
  restDaysUsed: number;
  restDaysLeft: number;
}

export interface GamificationStats {
  tasksCompleted: number;
  checkIns: number;
  feedback: number;
}

export interface Achievement {
  key: string;
  label: string;
  description: string;
  category: "consistency" | "focus" | "energy" | "growth";
  value: number;
  target: number;
  percent: number;
  unlocked: boolean;
}

export interface RecentXpEvent extends XpEvent {
  label: string;
}

export interface Gamification {
  xpTotal: number;
  todayCompleted: number;
  level: LevelState;
  streak: StreakState;
  week: WeekState;
  days: ActivityDay[];
  stats: GamificationStats;
  achievements: Achievement[];
  recent: RecentXpEvent[];
}

/* ---------------------------------------------------------------- date math --- */
const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const shiftKey = (key: string, days: number) => {
  const d = new Date(`${key}T12:00:00`);
  d.setDate(d.getDate() + days);
  return keyOf(d);
};

export const mondayOf = (key: string) => {
  const d = new Date(`${key}T12:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return keyOf(d);
};

/* -------------------------------------------------------------------- rules --- */
const isTaskAction = (action: string) => action === "task_complete" || action === "subtask_complete";
const isFeedbackAction = (action: string) => action === "feedback" || action === "feedback_logged";

export function levelFor(xpTotal: number): LevelState {
  const safeXp = Math.max(0, xpTotal);
  let index = 0;
  for (let i = 0; i < LEVELS.length; i += 1) {
    if (safeXp >= LEVELS[i].min) index = i;
  }
  const current = LEVELS[index];
  const next = LEVELS[index + 1] ?? null;
  const into = safeXp - current.min;
  const span = next ? next.min - current.min : 0;
  const remaining = next ? Math.max(0, next.min - safeXp) : 0;
  const percent = next ? Math.min(100, Math.round((into / span) * 100)) : 100;
  return { current, next, into, span, remaining, percent };
}

/** Worked days advance a streak; planned rest days bridge gaps without adding to the count. */
function streakFor(workedDays: Set<string>, restDays: Set<string>, today: string): StreakState {
  const bridges = (key: string) => workedDays.has(key) || restDays.has(key);
  const countedToday = workedDays.has(today);
  let cursor = bridges(today) ? today : shiftKey(today, -1);
  let current = 0;
  while (bridges(cursor)) {
    if (workedDays.has(cursor)) current += 1;
    cursor = shiftKey(cursor, -1);
  }

  const all = [...new Set([...workedDays, ...restDays])].filter((day) => day <= today).sort();
  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const key of all) {
    if (!previous || shiftKey(previous, 1) !== key) run = 0;
    if (workedDays.has(key)) run += 1;
    if (run > longest) longest = run;
    previous = key;
  }

  return { current, longest: Math.max(longest, current), countedToday };
}

function bestWeekCount(workedDays: Set<string>): number {
  const byWeek = new Map<string, number>();
  for (const day of workedDays) {
    const monday = mondayOf(day);
    byWeek.set(monday, (byWeek.get(monday) ?? 0) + 1);
  }
  let best = 0;
  for (const n of byWeek.values()) {
    if (n > best) best = n;
  }
  return best;
}

function makeAchievement(
  key: string,
  label: string,
  description: string,
  category: Achievement["category"],
  raw: number,
  target: number,
): Achievement {
  const value = Math.min(Math.max(0, raw), target);
  return {
    key,
    label,
    description,
    category,
    value,
    target,
    percent: Math.round((value / target) * 100),
    unlocked: raw >= target,
  };
}

/* ------------------------------------------------------------------- derive --- */
export function deriveGamification(
  events: XpEvent[] = [],
  restDays: RestDay[] = [],
  today: string = keyOf(new Date()),
): Gamification {
  const xpTotal = events.reduce((sum, e) => sum + (e.xp || 0), 0);

  const tasksByDay = new Map<string, number>();
  let tasksCompleted = 0;
  let checkIns = 0;
  let feedback = 0;

  for (const event of events) {
    if (isTaskAction(event.action)) {
      tasksCompleted += 1;
      tasksByDay.set(event.day, (tasksByDay.get(event.day) ?? 0) + 1);
    } else if (event.action === "checkin") {
      checkIns += 1;
    } else if (isFeedbackAction(event.action)) {
      feedback += 1;
    }
  }

  const workedDays = new Set(tasksByDay.keys());
  const restSet = new Set(restDays.map((r) => r.day));
  const streak = streakFor(workedDays, restSet, today);
  const todayCompleted = tasksByDay.get(today) ?? 0;

  const monday = mondayOf(today);
  const weekDays: ActivityDay[] = Array.from({ length: 7 }, (_, i) => {
    const day = shiftKey(monday, i);
    return {
      day,
      tasks_completed: tasksByDay.get(day) ?? 0,
      rest_day: restSet.has(day),
    };
  });
  const weekCompleted = weekDays.filter((d) => d.tasks_completed > 0).length;
  const restDaysUsed = weekDays.filter((d) => d.rest_day).length;

  const allDayKeys = [...new Set([...tasksByDay.keys(), ...restSet])].sort();
  const days: ActivityDay[] = allDayKeys.map((day) => ({
    day,
    tasks_completed: tasksByDay.get(day) ?? 0,
    rest_day: restSet.has(day),
  }));

  const stats: GamificationStats = { tasksCompleted, checkIns, feedback };
  const bestWeek = Math.max(weekCompleted, bestWeekCount(workedDays));

  // Finding Your Rhythm stays first so new students see "Next: Finding Your Rhythm" on the dashboard.
  const achievements: Achievement[] = [
    makeAchievement("finding_rhythm", "Finding Your Rhythm", "Keep a 3-day streak of completed work.", "consistency", streak.longest, 3),
    makeAchievement("first_task", "First Finish", "Complete your first planned task.", "focus", tasksCompleted, 1),
    makeAchievement("first_checkin", "Checking In", "Log your first energy check-in.", "energy", checkIns, 1),
    makeAchievement("first_feedback", "Honest Reflection", "Log feedback after finishing a task.", "growth", feedback, 1),
    makeAchievement("weekly_goal", "Full Week", "Finish planned work on 5 days in a week.", "consistency", bestWeek, WEEKLY_TARGET),
    makeAchievement("streak_7", "Seven-Day Rhythm", "Keep a 7-day streak going.", "consistency", streak.longest, 7),
    makeAchievement("tasks_10", "Ten Done", "Finish 10 planned tasks.", "focus", tasksCompleted, 10),
    makeAchievement("tasks_25", "Steady Finisher", "Finish 25 planned tasks.", "focus", tasksCompleted, 25),
    makeAchievement("checkins_10", "Energy Aware", "Log 10 energy check-ins.", "energy", checkIns, 10),
    makeAchievement("feedback_10", "Calibrated", "Log feedback on 10 study sessions.", "growth", feedback, 10),
  ];

  const recent: RecentXpEvent[] = [...events]
    .sort((a, b) => (a.created_date < b.created_date ? 1 : a.created_date > b.created_date ? -1 : 0))
    .slice(0, 8)
    .map((event) => ({ ...event, label: xpLabelFor(event.action, event.note) }));

  return {
    xpTotal,
    todayCompleted,
    level: levelFor(xpTotal),
    streak,
    week: {
      days: weekDays,
      completed: weekCompleted,
      target: WEEKLY_TARGET,
      restDaysUsed,
      restDaysLeft: Math.max(0, REST_DAYS_PER_WEEK - restDaysUsed),
    },
    days,
    stats,
    achievements,
    recent,
  };
}

export function diffGamification(before: Gamification, after: Gamification) {
  const levelUp =
    after.level.current.level > before.level.current.level
      ? { level: after.level.current.level, name: after.level.current.name }
      : null;
  const wasUnlocked = new Set(before.achievements.filter((a) => a.unlocked).map((a) => a.key));
  const unlocked = after.achievements
    .filter((a) => a.unlocked && !wasUnlocked.has(a.key))
    .map((a) => ({ key: a.key, label: a.label, description: a.description }));
  return { levelUp, unlocked };
}

/** The locked achievement closest to unlocking. */
export const nextAchievement = (achievements: Achievement[] = []): Achievement | null =>
  achievements.filter((a) => !a.unlocked).sort((a, b) => b.percent - a.percent)[0] ?? null;
