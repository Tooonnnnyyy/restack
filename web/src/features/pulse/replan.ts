/**
 * [INPUT]: depends on entities (AcademicTask, CalendarEvent), freeWindowsFromNow/rankTasks/planBlocks from ./recommendation,
 *          awardXp from @/features/gamification/xp
 * [OUTPUT]: provides crashReplan({ tasks, events, predictions, now }) -> { recoveryUntil, moves[], summary } and isPulseBlock(event)
 * [POS]: the ReStack "I'm crashing" re-plan inside PULSE. Books a 45-minute recovery block now, then re-plans the rest of
 *        today's open tasks into free windows after it, demanding work first into the windows with the most predicted
 *        energy, and writes scheduled_start/end so Schedule, Connections export and Google sync all see the new plan.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { entities } from "@/data/entities";
import type { AcademicTask, CalendarEvent } from "@/data/types";
import { awardXp } from "@/features/gamification/xp";
import { formatTime } from "@/lib/format";
import type { PredictionRow } from "./model";
import { freeWindowsFromNow, planBlocks, rankTasks } from "./recommendation";

export const RECOVERY_MINUTES = 45;
/** From 7pm a crash protects sleep: deep work moves to tomorrow and nothing is planned after 10pm. */
const LATE_HOUR = 19;
const LAST_HOUR = 22;

/** Study blocks PULSE itself put on the calendar: they are the plan, not busy time, and a re-plan replaces them. */
export const isPulseBlock = (e: { task_id?: string | null; notes?: string | null; event_type?: string }) =>
  !!e.task_id || (e.event_type === "study" && /by PULSE|PULSE Companion/.test(e.notes ?? ""));

export interface ReplanMove {
  task: AcademicTask;
  start: Date;
  end: Date;
}

export async function crashReplan({
  tasks,
  events,
  predictions,
  now = new Date(),
}: {
  tasks: AcademicTask[];
  events: CalendarEvent[];
  predictions: PredictionRow[];
  now?: Date;
}) {
  const recoveryUntil = new Date(now.getTime() + RECOVERY_MINUTES * 6e4);
  const recovery = await entities.CalendarEvent.create({
    title: "Recovery break",
    event_type: "personal",
    start_time: now.toISOString(),
    end_time: recoveryUntil.toISOString(),
    source: "pulse",
    notes: "Booked by PULSE after an energy crash.",
    all_day: false,
  });

  // Earlier PULSE blocks that have not started are superseded by this re-plan.
  for (const event of events.filter((e) => isPulseBlock(e) && new Date(e.start_time) > now)) await entities.CalendarEvent.delete(event.id);
  const busy = [...events.filter((e) => !isPulseBlock(e)), recovery];
  const late = recoveryUntil.getHours() >= LATE_HOUR;
  const windows = freeWindowsFromNow(busy, { now: recoveryUntil, sleep: late ? LAST_HOUR : 23 });
  const energyAt = (d: Date) => predictions.reduce((best, p) => (Math.abs(p.hour - d.getHours()) < Math.abs(best.hour - d.getHours()) ? p : best), predictions[0] ?? { hour: 0, predicted_energy: 5 }).predicted_energy;
  const byEnergy = [...windows].sort((a, b) => energyAt(b.start) - energyAt(a.start));
  const open = tasks.filter((t) => t.status !== "done" && !t.parent_task_id && !(late && t.cognitive_demand === "high"));
  const deferred = late ? tasks.filter((t) => t.status !== "done" && !t.parent_task_id && t.cognitive_demand === "high").length : 0;
  // Rank with low current energy so light work is not pushed out, then hand the best windows to the hardest tasks.
  const ranked = rankTasks(open, { energy: 3, windows: byEnergy, predictions, now: recoveryUntil });
  const demandOrder = { high: 0, medium: 1, low: 2 } as const;
  ranked.sort((a, b) => demandOrder[a.task.cognitive_demand] - demandOrder[b.task.cognitive_demand]);
  const blocks = planBlocks(ranked, byEnergy, 6);

  const moves: ReplanMove[] = [];
  const firstBlockFor = new Map<string, (typeof blocks)[number]>();
  for (const block of blocks) if (!firstBlockFor.has(block.task.id)) firstBlockFor.set(block.task.id, block);
  for (const block of firstBlockFor.values()) {
    await entities.AcademicTask.update(block.task.id, { scheduled_start: block.start.toISOString(), scheduled_end: block.end.toISOString() });
    await entities.CalendarEvent.create({
      title: block.task.title,
      event_type: "study",
      start_time: block.start.toISOString(),
      end_time: block.end.toISOString(),
      notes: "Planned by PULSE after an energy crash.",
      source: "pulse",
      task_id: block.task.id,
      all_day: false,
    });
    moves.push({ task: block.task, start: block.start, end: block.end });
  }
  moves.sort((a, b) => a.start.getTime() - b.start.getTime());
  await awardXp("replan", { sourceId: `replan-${recovery.id}` });
  return {
    recoveryUntil,
    moves,
    deferred,
    summary: [
      `Rest until ${formatTime(recoveryUntil)}.`,
      moves.length ? `${moves.map((m) => `${m.task.title} at ${formatTime(m.start)}`).join(", ")}.` : "Nothing else needs to move today.",
      deferred ? `${deferred} deep-focus ${deferred === 1 ? "task moves" : "tasks move"} to tomorrow so tonight's sleep stays protected.` : "",
    ]
      .filter(Boolean)
      .join(" "),
  };
}
