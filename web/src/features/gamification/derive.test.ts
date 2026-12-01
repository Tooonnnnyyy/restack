/**
 * [INPUT]: depends on vitest, deriveGamification, diffGamification, levelFor, nextAchievement, LEVELS from ./derive,
 *          and RestDay/XpEvent types from @/data/types
 * [OUTPUT]: provides unit tests for the gamification read model
 * [POS]: test suite of web/src/features/gamification covering levels, streaks with/without rest days, week dots, stats and unlocks
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { describe, expect, it } from "vitest";
import type { RestDay, XpEvent } from "@/data/types";
import { deriveGamification, diffGamification, levelFor, LEVELS, nextAchievement } from "./derive";

let seq = 0;

function makeEvent(overrides: Partial<XpEvent> & { action: string; day: string; xp: number }): XpEvent {
  seq += 1;
  const created = overrides.created_date ?? `${overrides.day}T12:00:${String(seq % 60).padStart(2, "0")}.000Z`;
  return {
    id: `ev-${seq}`,
    user_id: "u-1",
    created_date: created,
    updated_date: created,
    source_id: `src-${seq}`,
    note: null,
    minutes: null,
    day_window: "morning",
    ...overrides,
  };
}

function makeRestDay(day: string): RestDay {
  seq += 1;
  return {
    id: `rd-${seq}`,
    user_id: "u-1",
    created_date: `${day}T09:00:00.000Z`,
    updated_date: `${day}T09:00:00.000Z`,
    day,
  };
}

describe("levelFor", () => {
  it("starts at Level 1 Getting Started with full remaining XP to L2", () => {
    const level = levelFor(0);
    expect(level.current).toEqual({ level: 1, name: "Getting Started", min: 0 });
    expect(level.next?.level).toBe(2);
    expect(level.into).toBe(0);
    expect(level.span).toBe(LEVELS[1].min);
    expect(level.remaining).toBe(LEVELS[1].min);
    expect(level.percent).toBe(0);
  });

  it("advances cleanly across level boundaries and caps at top level", () => {
    const mid = levelFor(275);
    expect(mid.current.level).toBe(2);
    expect(mid.next?.level).toBe(3);
    expect(mid.into).toBe(125);
    expect(mid.span).toBe(250);
    expect(mid.remaining).toBe(125);
    expect(mid.percent).toBe(50);

    const top = levelFor(3000);
    expect(top.current.level).toBe(6);
    expect(top.next).toBeNull();
    expect(top.into).toBe(800);
    expect(top.span).toBe(0);
    expect(top.remaining).toBe(0);
    expect(top.percent).toBe(100);
  });
});

describe("deriveGamification — streaks", () => {
  it("counts consecutive worked days without rest days and breaks on missed days", () => {
    const events = [
      makeEvent({ action: "task_complete", day: "2026-11-23", xp: 24 }),
      makeEvent({ action: "task_complete", day: "2026-11-24", xp: 24 }),
      // 2026-11-25 missed -> breaks previous 2-day run
      makeEvent({ action: "task_complete", day: "2026-11-26", xp: 24 }),
      makeEvent({ action: "subtask_complete", day: "2026-11-27", xp: 8 }),
      makeEvent({ action: "task_complete", day: "2026-11-28", xp: 30 }),
    ];

    const state = deriveGamification(events, [], "2026-11-28");
    expect(state.streak).toEqual({ current: 3, longest: 3, countedToday: true });
    expect(state.todayCompleted).toBe(1);

    // Next day before completing anything: yesterday still keeps the 3-day streak active.
    const nextMorning = deriveGamification(events, [], "2026-11-29");
    expect(nextMorning.streak).toEqual({ current: 3, longest: 3, countedToday: false });
    expect(nextMorning.todayCompleted).toBe(0);
  });

  it("bridges a streak across planned rest days without counting rest days as worked days", () => {
    const events = [
      makeEvent({ action: "task_complete", day: "2026-11-23", xp: 24 }),
      makeEvent({ action: "task_complete", day: "2026-11-24", xp: 24 }),
      // 2026-11-25 is a planned rest day
      makeEvent({ action: "task_complete", day: "2026-11-26", xp: 24 }),
    ];
    const restDays = [makeRestDay("2026-11-25")];

    const state = deriveGamification(events, restDays, "2026-11-26");
    expect(state.streak).toEqual({ current: 3, longest: 3, countedToday: true });

    // Rest days alone never fabricate a streak.
    const restOnly = deriveGamification([], [makeRestDay("2026-11-25"), makeRestDay("2026-11-26")], "2026-11-26");
    expect(restOnly.streak).toEqual({ current: 0, longest: 0, countedToday: false });
  });
});

describe("deriveGamification — week dots, stats and recent labels", () => {
  it("builds Monday-to-Sunday week dots with task counts, rest flags and weekly totals", () => {
    // 2026-11-26 is Thursday; Monday is 2026-11-23, Sunday is 2026-11-29.
    const events = [
      makeEvent({ action: "task_complete", day: "2026-11-23", xp: 24, note: "Problem set 4" }),
      makeEvent({ action: "subtask_complete", day: "2026-11-23", xp: 8 }),
      makeEvent({ action: "checkin", day: "2026-11-24", xp: 10 }),
      makeEvent({ action: "task_complete", day: "2026-11-26", xp: 30 }),
      makeEvent({ action: "feedback", day: "2026-11-26", xp: 6 }),
    ];
    const restDays = [makeRestDay("2026-11-25")];

    const state = deriveGamification(events, restDays, "2026-11-26");
    expect(state.xpTotal).toBe(78);
    expect(state.stats).toEqual({ tasksCompleted: 3, checkIns: 1, feedback: 1 });
    expect(state.week.days).toHaveLength(7);
    expect(state.week.days[0]).toEqual({ day: "2026-11-23", tasks_completed: 2, rest_day: false });
    expect(state.week.days[1]).toEqual({ day: "2026-11-24", tasks_completed: 0, rest_day: false });
    expect(state.week.days[2]).toEqual({ day: "2026-11-25", tasks_completed: 0, rest_day: true });
    expect(state.week.days[3]).toEqual({ day: "2026-11-26", tasks_completed: 1, rest_day: false });
    expect(state.week.completed).toBe(2);
    expect(state.week.target).toBe(5);
    expect(state.week.restDaysUsed).toBe(1);
    expect(state.week.restDaysLeft).toBe(1);

    // Recent items expose human-readable labels (note when provided, else rule label).
    expect(state.recent.some((r) => r.label === "Problem set 4")).toBe(true);
    expect(state.recent.some((r) => r.label === "Energy check-in")).toBe(true);
    expect(state.recent.some((r) => r.label === "Session feedback logged")).toBe(true);
  });
});

describe("deriveGamification — achievements & unlocks", () => {
  it("surfaces Finding Your Rhythm first on an empty account and detects unlocks via diffGamification", () => {
    const empty = deriveGamification([], [], "2026-11-26");
    const next = nextAchievement(empty.achievements);
    expect(next?.label).toBe("Finding Your Rhythm");
    expect(next?.value).toBe(0);
    expect(next?.target).toBe(3);

    const afterFirstTask = deriveGamification(
      [makeEvent({ action: "task_complete", day: "2026-11-26", xp: 24 })],
      [],
      "2026-11-26",
    );
    const diff = diffGamification(empty, afterFirstTask);
    expect(diff.levelUp).toBeNull();
    expect(diff.unlocked.map((u) => u.key)).toEqual(["first_task"]);

    const firstTaskBadge = afterFirstTask.achievements.find((a) => a.key === "first_task");
    expect(firstTaskBadge).toMatchObject({ value: 1, target: 1, percent: 100, unlocked: true });
  });
});
