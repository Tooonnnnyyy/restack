/**
 * [INPUT]: depends on formatMinutes from @/lib/format and AcademicTask/CalendarEvent types
 * [OUTPUT]: provides freeWindowsFromNow, freeWindowsForDay, rankTasks, planBlocks, PRIORITY_LABELS, TASK_CATEGORIES
 * [POS]: "What should I work on now?" engine of web/src/features/pulse, ported 1:1 from recommendation-D_r70Jk3.js.
 *        Score = 30% energy match + 18% fit + 26% urgency + 16% priority + 10% energy where the session would end.
 *        Minified exports: a=rankTasks i=planBlocks n=TASK_CATEGORIES o=freeWindowsForDay r=freeWindowsFromNow t=PRIORITY_LABELS
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { formatMinutes } from "@/lib/format";
import type { AcademicTask, CalendarEvent } from "@/data/types";
import type { PredictionRow } from "./model";

const DEMAND_ENERGY: Record<string, number> = { low: 3, medium: 6, high: 9 };
const DEMAND_WORD: Record<string, string> = { low: "light", medium: "moderate", high: "deep" };
const PRIORITY_WEIGHT: Record<string, number> = { low: 0.25, medium: 0.6, high: 1 };

export const PRIORITY_LABELS: Record<string, string> = { low: "Low priority", medium: "Medium priority", high: "High priority" };
export const TASK_CATEGORIES = ["Reading", "Writing", "Problem set", "Lab", "Research", "Exam prep", "Presentation", "Admin"];

export interface FreeWindow {
  start: Date;
  end: Date;
  minutes: number;
  until: string | null;
}

type EventLike = Pick<CalendarEvent, "start_time" | "end_time" | "title">;

/** Free gaps between events from now (rounded up to the next quarter hour) until bedtime. */
export function freeWindowsFromNow(
  events: EventLike[] = [],
  { now = new Date(), wake = 7, sleep = 23, minMinutes = 20 }: { now?: Date; wake?: number; sleep?: number; minMinutes?: number } = {},
): FreeWindow[] {
  const dayStart = new Date(now);
  dayStart.setHours(wake, 0, 0, 0);
  const dayEnd = new Date(now);
  dayEnd.setHours(sleep, 0, 0, 0);
  const rounded = new Date(now);
  rounded.setSeconds(0, 0);
  rounded.setMinutes(Math.ceil(rounded.getMinutes() / 15) * 15);
  let cursor = rounded > dayStart ? rounded : dayStart;
  if (cursor >= dayEnd) return [];
  return gaps(events, cursor, dayEnd, minMinutes);
}

/** Free gaps across a whole day, wake to sleep. */
export function freeWindowsForDay(
  events: EventLike[] = [],
  day: Date = new Date(),
  { wake = 7, sleep = 23, minMinutes = 15 }: { wake?: number; sleep?: number; minMinutes?: number } = {},
): FreeWindow[] {
  const dayStart = new Date(day);
  dayStart.setHours(wake, 0, 0, 0);
  const dayEnd = new Date(day);
  dayEnd.setHours(sleep, 0, 0, 0);
  return gaps(events, dayStart, dayEnd, minMinutes);
}

function gaps(events: EventLike[], from: Date, to: Date, minMinutes: number): FreeWindow[] {
  const busy = events
    .map((event) => ({ event, start: new Date(event.start_time), end: new Date(event.end_time) }))
    .filter((b) => b.end > from && b.start < to)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const windows: FreeWindow[] = [];
  let cursor = from;
  for (const b of busy) {
    if (b.start > cursor) {
      const minutes = (b.start.getTime() - cursor.getTime()) / 6e4;
      if (minutes >= minMinutes) {
        windows.push({ start: new Date(cursor), end: new Date(b.start), minutes: Math.round(minutes), until: b.event.title });
      }
    }
    if (b.end > cursor) cursor = b.end;
  }
  if (to > cursor) {
    const minutes = (to.getTime() - cursor.getTime()) / 6e4;
    if (minutes >= minMinutes) windows.push({ start: new Date(cursor), end: new Date(to), minutes: Math.round(minutes), until: null });
  }
  return windows;
}

function predictionAt(predictions: PredictionRow[] = [], when: Date = new Date()) {
  if (!predictions.length) return null;
  const hour = when.getHours();
  let best = predictions[0];
  for (const p of predictions) if (Math.abs(p.hour - hour) < Math.abs(best.hour - hour)) best = p;
  return best.predicted_energy;
}

const energyWord = (energy: number) => (energy <= 3.5 ? "low" : energy <= 6.5 ? "moderate" : "high");

export interface RankContext {
  energy: number;
  windows?: FreeWindow[];
  predictions?: PredictionRow[];
  now: Date;
}

export interface RankedTask {
  task: AcademicTask;
  score: number;
  sessionMinutes: number;
  split: boolean;
  urgent: boolean;
  hoursLeft: number;
  explanation: string;
}

function scoreTask(task: AcademicTask, ctx: RankContext & { availableMinutes: number }): RankedTask | null {
  const { energy, availableMinutes, now, predictions } = ctx;
  const demand = DEMAND_ENERGY[task.cognitive_demand] ?? 6;
  const duration = task.duration_minutes || 30;
  const hoursLeft = (new Date(task.deadline as string).getTime() - now.getTime()) / 36e5;
  const urgent = hoursLeft <= 36;
  const fits = duration <= availableMinutes;
  if (!fits && availableMinutes < 15) return null;
  const session = fits ? duration : Math.max(15, Math.floor(availableMinutes / 5) * 5);
  let energyMatch = Math.max(0, 1 - Math.abs(demand - energy) / 7);
  if (urgent) energyMatch = Math.max(energyMatch, 0.5);
  const fit = Math.min(1, session / duration);
  const urgency = hoursLeft <= 0 ? 1 : Math.max(0, 1 - hoursLeft / 96);
  const priority = PRIORITY_WEIGHT[task.priority] ?? 0.6;
  const endEnergy = predictionAt(predictions, new Date(now.getTime() + session * 6e4));
  const sustain = endEnergy == null ? 0.75 : Math.max(0, Math.min(1, endEnergy / Math.max(energy, 1)));
  const raw = 100 * (0.3 * energyMatch + 0.18 * fit + 0.26 * urgency + 0.16 * priority + 0.1 * sustain);

  const why: string[] = [];
  why.push(`You have ${formatMinutes(availableMinutes)} available and your current energy is ${energyWord(energy)}.`);
  if (fits) why.push(`This ${formatMinutes(duration)} ${DEMAND_WORD[task.cognitive_demand] || "steady"}-focus task fits the whole window.`);
  else why.push(`It needs ${formatMinutes(duration)}, so PULSE suggests a ${formatMinutes(session)} session now and the rest later.`);
  if (hoursLeft <= 0) why.push("It is past its deadline, so it outranks everything else.");
  else if (hoursLeft <= 36) why.push(`Due in ${Math.max(1, Math.round(hoursLeft))}h, so it outranks comfort.`);
  else if (task.priority === "high") why.push("You marked it high priority.");

  return {
    task,
    score: Math.round(Math.max(1, Math.min(99, raw))),
    sessionMinutes: session,
    split: !fits,
    urgent,
    hoursLeft,
    explanation: why.join(" "),
  };
}

/** Unfinished tasks ranked for the first free window. Energy is on the 1-10 scale. */
export function rankTasks(tasks: AcademicTask[] = [], ctx: RankContext): RankedTask[] {
  const open = tasks.filter((t) => t.status !== "done");
  if (!open.length) return [];
  const availableMinutes = ctx.windows?.[0]?.minutes ?? 0;
  return open
    .map((task) => scoreTask(task, { ...ctx, availableMinutes }))
    .filter((r): r is RankedTask => r !== null)
    .sort((a, b) => b.score - a.score);
}

export interface PlannedBlock {
  task: AcademicTask;
  start: Date;
  end: Date;
  minutes: number;
  rest: number;
}

/** Greedy fill of free windows with ranked tasks, splitting long tasks; at most `limit` blocks. */
export function planBlocks(ranked: RankedTask[] = [], windows: FreeWindow[] = [], limit = 4): PlannedBlock[] {
  const queue = ranked.map((r) => ({ task: r.task, left: r.task.duration_minutes || 30, score: r.score }));
  const blocks: PlannedBlock[] = [];
  for (const w of windows) {
    let cursor = new Date(w.start);
    const end = new Date(w.end);
    for (const item of queue) {
      if (blocks.length >= limit) return blocks;
      if (item.left <= 0) continue;
      const room = (end.getTime() - cursor.getTime()) / 6e4;
      if (room < 15) break;
      const minutes = Math.min(item.left, Math.floor(room / 5) * 5);
      if (minutes < 15) continue;
      blocks.push({ task: item.task, start: new Date(cursor), end: new Date(cursor.getTime() + minutes * 6e4), minutes, rest: item.left - minutes });
      item.left -= minutes;
      cursor = new Date(cursor.getTime() + minutes * 6e4);
    }
  }
  return blocks;
}
