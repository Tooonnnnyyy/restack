/**
 * [INPUT]: depends on formatMinutes from @/lib/format and the AcademicTask type
 * [OUTPUT]: provides ASSESSMENT_LABELS, taskKindLabel, dailyLoad, deadlineClusters, courseLoad, minutesDueBy, capacityStatus
 * [POS]: workload math of web/src/features/pulse, ported 1:1 from workload-p_75uKkC.js. Compares estimated work due
 *        against free calendar time ("capacity check").
 *        Minified exports: a=dailyLoad i=minutesDueBy n=taskKindLabel o=courseLoad r=capacityStatus s=deadlineClusters t=ASSESSMENT_LABELS
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { formatMinutes } from "@/lib/format";
import type { AcademicTask } from "@/data/types";

export const ASSESSMENT_LABELS: Record<string, string> = {
  assignment: "Assignment",
  quiz: "Quiz",
  midterm: "Midterm",
  exam: "Exam",
  lab: "Lab",
  project: "Project",
  presentation: "Presentation",
  reading: "Reading",
  other: "Coursework",
};

const DAY_MS = 864e5;
const startOfDay = (value: string | number | Date) => {
  const d = new Date(value);
  d.setHours(0, 0, 0, 0);
  return d;
};

export const taskKindLabel = (task: Pick<AcademicTask, "assessment_type" | "parent_task_id">) =>
  ASSESSMENT_LABELS[task.assessment_type ?? ""] || (task.parent_task_id ? "Step" : "Task");

const openWithDeadline = (tasks: AcademicTask[] = []) => tasks.filter((t) => t.status !== "done" && t.deadline);

export interface DayLoad {
  day: Date;
  minutes: number;
  items: AcademicTask[];
}

export function dailyLoad(tasks: AcademicTask[] = [], { days = 14, from = new Date() }: { days?: number; from?: Date } = {}): DayLoad[] {
  const first = startOfDay(from);
  const rows: DayLoad[] = Array.from({ length: days }, (_, i) => ({ day: new Date(first.getTime() + i * DAY_MS), minutes: 0, items: [] }));
  for (const task of openWithDeadline(tasks)) {
    const index = Math.round((startOfDay(task.deadline as string).getTime() - first.getTime()) / DAY_MS);
    if (index < 0 || index >= days) continue;
    rows[index].minutes += Number(task.duration_minutes) || 0;
    rows[index].items.push(task);
  }
  return rows;
}

/** Runs of graded work whose deadlines sit within `windowHours` of each other ("crunch"). */
export function deadlineClusters(tasks: AcademicTask[] = [], { windowHours = 48, minCount = 2 } = {}) {
  const graded = openWithDeadline(tasks)
    .filter((t) => t.assessment_type && t.assessment_type !== "reading")
    .sort((a, b) => new Date(a.deadline as string).getTime() - new Date(b.deadline as string).getTime());
  const clusters: AcademicTask[][] = [];
  for (const task of graded) {
    const last = clusters[clusters.length - 1];
    if (last && (new Date(task.deadline as string).getTime() - new Date(last[last.length - 1].deadline as string).getTime()) / 36e5 <= windowHours) {
      last.push(task);
    } else {
      clusters.push([task]);
    }
  }
  return clusters.filter((c) => c.length >= minCount);
}

export interface CourseLoad {
  course: string;
  course_name: string;
  minutes: number;
  count: number;
}

export function courseLoad(tasks: AcademicTask[] = []): CourseLoad[] {
  const byCourse = new Map<string, CourseLoad>();
  for (const task of openWithDeadline(tasks)) {
    const key = task.course || "No course";
    const row = byCourse.get(key) || { course: key, course_name: task.course_name || "", minutes: 0, count: 0 };
    row.minutes += Number(task.duration_minutes) || 0;
    row.count += 1;
    if (!row.course_name && task.course_name) row.course_name = task.course_name;
    byCourse.set(key, row);
  }
  return [...byCourse.values()].sort((a, b) => b.minutes - a.minutes);
}

export const minutesDueBy = (tasks: AcademicTask[] = [], by: Date) =>
  openWithDeadline(tasks)
    .filter((t) => new Date(t.deadline as string) <= by)
    .reduce((sum, t) => sum + (Number(t.duration_minutes) || 0), 0);

export interface CapacityStatus {
  status: "clear" | "tight" | "ok";
  shortfall: number;
  headline: string;
  detail: string;
}

export function capacityStatus({
  dueMinutes = 0,
  freeMinutes = 0,
  assessments = 0,
  days = 7,
}: {
  dueMinutes?: number;
  freeMinutes?: number;
  assessments?: number;
  days?: number;
}): CapacityStatus {
  const gap = dueMinutes - freeMinutes;
  if (assessments === 0 && dueMinutes === 0) {
    return {
      status: "clear",
      shortfall: 0,
      headline: "Nothing due in the next week.",
      detail: "Add a task with a deadline and PULSE will compare it against your free time.",
    };
  }
  if (gap > 0) {
    return {
      status: "tight",
      shortfall: gap,
      headline: `Your free time may not cover the next ${days} days.`,
      detail: `About ${formatMinutes(dueMinutes)} of estimated work is due and you have roughly ${formatMinutes(freeMinutes)} of free calendar time. Consider trimming scope, moving a low-priority task, or adding a study block.`,
    };
  }
  return {
    status: "ok",
    shortfall: 0,
    headline: "Your free time covers what is due.",
    detail: `About ${formatMinutes(dueMinutes)} of estimated work is due, with roughly ${formatMinutes(freeMinutes)} free in the calendar. Estimates come from your own task durations.`,
  };
}
