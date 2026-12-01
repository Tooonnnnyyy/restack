/**
 * [INPUT]: depends on loadDashboard (@/features/pulse/store), rankTasks/planBlocks/freeWindowsFromNow, crashReplan,
 *          getGamification, loadReadiness, entities.AcademicTask, embedTexts/isLocalModelReady (on-device model)
 * [OUTPUT]: provides classifyIntent(message) and runIntent(intent, message) -> reply text, plus confirmPending(message)
 * [POS]: the acting half of the PULSE Companion. brain.ts handles drafts (new task, check-in, breakdown, wellbeing);
 *        this module answers the questions students actually ask — "what now?", "plan my evening", "what's due",
 *        "I'm crashing", "how am I doing" — from their real tasks, calendar, energy and body data, and can write the
 *        plan into the schedule when the student says yes. Intent: keyword rules first, on-device embeddings second.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { entities } from "@/data/entities";
import { embedTexts, isLocalModelReady } from "@/features/ai/localModel";
import { getGamification } from "@/features/gamification/xp";
import { loadReadiness } from "@/features/health/store";
import { checkInEnergy5, ENERGY_LABELS, nearestPrediction, parseClock } from "@/features/pulse/model";
import { freeWindowsFromNow, planBlocks, rankTasks, type FreeWindow, type PlannedBlock } from "@/features/pulse/recommendation";
import { crashReplan, isPulseBlock } from "@/features/pulse/replan";
import { loadDashboard, type DashboardData } from "@/features/pulse/store";
import { capacityStatus, minutesDueBy } from "@/features/pulse/workload";
import { deadlineLabel, formatMinutes, formatShortDate, formatTime, greeting } from "@/lib/format";

export type Intent = "greet" | "next" | "plan" | "due" | "crash" | "status" | "help" | "unknown";

/* --------------------------------------------------------------- intents --- */
const RULES: [Intent, RegExp][] = [
  ["crash", /\b(crash(ing|ed)?|exhausted|drained|wiped|burn(t|ed)?\s*out|no\s+energy|can'?t\s+(do\s+(this|it|anything)|go\s+on|keep\s+going)|so\s+tired|dead\s+tired|running\s+on\s+empty)\b/i],
  ["status", /\b(how\s+am\s+i\s+doing|streak|xp|level|progress|achievement|badge)\b/i],
  ["due", /\b(what'?s?\s+due|due\s+(soon|this|next|today|tomorrow)|deadlines?|this\s+week|upcoming)\b/i],
  ["plan", /\b(plan|schedule|organi[sz]e|my\s+(day|evening|afternoon|morning|night)|rest\s+of\s+(the\s+)?(day|today)|tonight)\b/i],
  ["next", /\b(what\s+(now|next|should|can|to)|which\s+(task|one)|work\s+on|start\s+with|focus\s+on|recommend|suggest|where\s+do\s+i\s+start|next\s+task)\b|^\s*(what|now|next)\s*\??\s*$/i],
  ["help", /\b(help|what\s+can\s+you\s+do|how\s+does\s+this\s+work|commands?)\b/i],
  ["greet", /^\s*(hi|hey|hello|yo|sup|hiya|good\s+(morning|afternoon|evening)|morning|evening)\b/i],
];

const PROTOTYPES: Record<Exclude<Intent, "unknown" | "greet" | "help">, string[]> = {
  next: ["what should I study now", "which task should I do first", "I have some free time, what do I do", "help me pick a task"],
  plan: ["plan my evening", "make a schedule for the rest of today", "organize my study time today", "build my plan"],
  due: ["what assignments are coming up", "what do I have due soon", "what deadlines this week", "am I behind on anything"],
  crash: ["I have no energy left", "I'm too tired to study", "I feel burnt out", "my brain is fried"],
  status: ["how is my streak going", "show my progress", "how many points do I have", "am I being consistent"],
};

let prototypeVectors: Promise<{ intent: Intent; vector: number[] }[]> | null = null;
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

async function semanticIntent(message: string): Promise<Intent | null> {
  if (!isLocalModelReady()) return null;
  prototypeVectors ??= (async () => {
    const entries = Object.entries(PROTOTYPES).flatMap(([intent, phrases]) => phrases.map((p) => ({ intent: intent as Intent, p })));
    const vectors = await embedTexts(entries.map((e) => e.p));
    return entries.map((e, i) => ({ intent: e.intent, vector: vectors[i] }));
  })();
  const [[query], prototypes] = await Promise.all([embedTexts([message]), prototypeVectors]);
  const best = prototypes.map((p) => ({ intent: p.intent, score: dot(query, p.vector) })).sort((a, b) => b.score - a.score)[0];
  return best && best.score >= 0.5 ? best.intent : null;
}

export async function classifyIntent(message: string): Promise<Intent> {
  for (const [intent, pattern] of RULES) if (pattern.test(message)) return intent;
  return (await semanticIntent(message).catch(() => null)) ?? (message.trim().split(/\s+/).length <= 3 ? "greet" : "unknown");
}

/* --------------------------------------------------------------- context --- */
interface Context extends DashboardData {
  now: Date;
  planned: DashboardData["events"];
  energy: number;
  energySource: string;
  windows: FreeWindow[];
  tomorrowWindows: FreeWindow[];
  open: DashboardData["tasks"];
}

async function context(): Promise<Context> {
  const data = await loadDashboard();
  const now = new Date();
  // Stop planning 30 minutes before bedtime so the plan never eats into sleep.
  const sleep = Math.max(19, Math.min(23, Math.floor(parseClock(data.profile?.sleep_time, 23) - 0.5)));
  const wake = Math.floor(parseClock(data.profile?.wake_time, 7.5));
  const logged = checkInEnergy5(data.checkIn);
  const predicted = nearestPrediction(data.predictions, now.getHours());
  const energy = logged ?? (predicted != null ? Math.max(1, Math.min(5, Math.round(predicted / 2))) : 3);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(wake, 0, 0, 0);
  return {
    ...data,
    now,
    energy,
    energySource: logged != null && data.checkIn ? `your ${formatTime(data.checkIn.recorded_at)} check-in` : "your predicted curve",
    planned: data.events.filter((e) => isPulseBlock(e) && new Date(e.end_time) > now).sort((a, b) => +new Date(a.start_time) - +new Date(b.start_time)),
    windows: freeWindowsFromNow(data.events.filter((e) => !isPulseBlock(e)), { now, sleep, minMinutes: 20 }),
    tomorrowWindows: freeWindowsFromNow(data.tomorrowEvents.filter((e) => !isPulseBlock(e)), { now: tomorrow, wake, sleep, minMinutes: 20 }),
    open: data.tasks.filter((t) => t.status !== "done" && !t.parent_task_id),
  };
}

const windowText = (w: FreeWindow) => `${formatTime(w.start)}–${formatTime(w.end)} (${formatMinutes(w.minutes)})`;

/* --------------------------------------------------------------- pending --- */
// A plan the Companion offered and the student can accept with "yes". Kept for 30 minutes on this device.
const PENDING_KEY = "pulse:companion:pending";
interface Pending {
  at: number;
  blocks: { taskId: string; title: string; start: string; end: string }[];
}

function offer(blocks: PlannedBlock[]) {
  const pending: Pending = {
    at: Date.now(),
    blocks: blocks.map((b) => ({ taskId: b.task.id, title: b.task.title, start: b.start.toISOString(), end: b.end.toISOString() })),
  };
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch {
    /* storage blocked: the offer simply cannot be accepted later */
  }
}

export async function confirmPending(message: string): Promise<string | null> {
  if (!/^\s*(yes|yep|yeah|sure|ok(ay)?|do\s+it|schedule\s+(it|them|that)|save\s+(it|the\s+plan)|sounds\s+good|go)\b/i.test(message)) return null;
  let pending: Pending | null = null;
  try {
    pending = JSON.parse(localStorage.getItem(PENDING_KEY) ?? "null");
  } catch {
    pending = null;
  }
  if (!pending || Date.now() - pending.at > 30 * 6e4) return null;
  localStorage.removeItem(PENDING_KEY);
  // Replace earlier PULSE blocks that have not started yet, then write the new plan as calendar study blocks.
  const now = new Date().toISOString();
  const upcoming = await entities.CalendarEvent.filter({ start_time: { $gte: now } }, { limit: 500 });
  for (const event of upcoming.filter(isPulseBlock)) await entities.CalendarEvent.delete(event.id);
  for (const block of pending.blocks) {
    await entities.AcademicTask.update(block.taskId, { scheduled_start: block.start, scheduled_end: block.end, status: "todo" });
    await entities.CalendarEvent.create({
      title: block.title,
      event_type: "study",
      start_time: block.start,
      end_time: block.end,
      notes: "Planned by PULSE Companion.",
      source: "pulse",
      task_id: block.taskId,
      all_day: false,
    });
  }
  const list = pending.blocks.map((b) => `• ${formatTime(b.start)} ${b.title}`).join("\n");
  return `Done — it's on your schedule:\n${list}\nYou'll see the blocks on My Schedule, and Connections can send them to your calendar.`;
}

/* -------------------------------------------------------------- handlers --- */
function bestNext(ctx: Context) {
  const windows = ctx.windows.length ? ctx.windows : ctx.tomorrowWindows;
  const ranked = rankTasks(ctx.open, { energy: ctx.energy * 2, windows: windows.slice(0, 1), predictions: ctx.predictions, now: ctx.now });
  return { ranked, window: windows[0] ?? null, today: ctx.windows.length > 0 };
}

function plannedReply(ctx: Context) {
  const current = ctx.planned[0];
  const isNow = new Date(current.start_time) <= ctx.now;
  const rest = ctx.planned.slice(1, 4).map((e) => `• ${formatTime(e.start_time)} ${e.title}`).join("\n");
  return `${isNow ? "Right now" : `Next, at ${formatTime(current.start_time)}`}: ${current.title} (until ${formatTime(current.end_time)}) — that's your plan.${rest ? `\nAfter that:\n${rest}` : ""}\nEnergy ${ctx.energy}/5. Not feeling it? Say "I'm crashing" and I'll re-plan, or "plan my evening" for a fresh plan.`;
}

function nextReply(ctx: Context) {
  if (ctx.planned.length) return plannedReply(ctx);
  if (!ctx.open.length) return "You have no open tasks. Tell me what's coming up (for example: \"CHM 1321 lab report, 2h, due Friday\") and I'll set it up.";
  const { ranked, window, today } = bestNext(ctx);
  const best = ranked[0];
  if (!best || !window) return "There is no free block left today or tomorrow morning on your calendar. Clear one commitment, or tell me how much time you have (\"I have 30 minutes\").";
  const blocks = planBlocks([best], [window], 1);
  if (blocks.length) offer(blocks);
  const when = today ? (window.start.getTime() - ctx.now.getTime() < 20 * 6e4 ? "right now" : `at ${formatTime(window.start)}`) : `tomorrow at ${formatTime(window.start)}`;
  const course = best.task.course ? ` (${best.task.course})` : "";
  const session = best.split ? `a ${formatMinutes(best.sessionMinutes)} first session of ` : "";
  const runnerUp = ranked[1] ? `\nIf that feels too heavy: "${ranked[1].task.title}" (${formatMinutes(ranked[1].task.duration_minutes)}).` : "";
  return `Start ${when} with ${session}"${best.task.title}"${course} — ${deadlineLabel(best.task.deadline, ctx.now).toLowerCase()}, match ${best.score}/100.\nYour energy is ${ENERGY_LABELS[ctx.energy].toLowerCase()} (${ctx.energy}/5, from ${ctx.energySource}) and your free window is ${windowText(window)}.${runnerUp}\nSay "yes" and I'll put it on your schedule.`;
}

function planReply(ctx: Context) {
  if (!ctx.open.length) return "Nothing to plan yet — describe your assignments and deadlines and I'll lay out your time.";
  const windows = ctx.windows.length ? ctx.windows : ctx.tomorrowWindows;
  const label = ctx.windows.length ? "the rest of today" : "tomorrow";
  if (!windows.length) return "Your calendar has no free blocks left today or tomorrow. Want me to look for what to drop? Ask \"what's due\".";
  const ranked = rankTasks(ctx.open, { energy: ctx.energy * 2, windows, predictions: ctx.predictions, now: ctx.now });
  const byEnergy = [...windows].sort((a, b) => (nearestPrediction(ctx.predictions, b.start.getHours()) ?? 5) - (nearestPrediction(ctx.predictions, a.start.getHours()) ?? 5));
  const demand = { high: 0, medium: 1, low: 2 } as const;
  const blocks = planBlocks([...ranked].sort((a, b) => demand[a.task.cognitive_demand] - demand[b.task.cognitive_demand]), byEnergy, 4).sort(
    (a, b) => a.start.getTime() - b.start.getTime(),
  );
  if (!blocks.length) return `Your free time ${label} is in short gaps under 15 minutes — good for a review card or a reset, not deep work.`;
  offer(blocks);
  const lines = blocks.map((b) => `• ${formatTime(b.start)}–${formatTime(b.end)}  ${b.task.title}${b.rest > 0 ? ` (${formatMinutes(b.rest)} left after)` : ""}`).join("\n");
  const late = ctx.windows.length && ctx.now.getHours() >= 21 ? "\nIt's late — keep the last block light so you sleep on time." : "";
  return `Here's ${label}, hardest work in your highest-energy slots:\n${lines}${late}\nSay "yes" to put these on your schedule.`;
}

function dueReply(ctx: Context) {
  const week = new Date(ctx.now.getTime() + 7 * 864e5);
  const due = ctx.open.filter((t) => t.deadline && new Date(t.deadline) <= week).sort((a, b) => +new Date(a.deadline!) - +new Date(b.deadline!));
  if (!due.length) return "Nothing is due in the next 7 days. A good time to get ahead on the biggest project.";
  const freeMinutes = ctx.windows.reduce((s, w) => s + w.minutes, 0) + ctx.tomorrowWindows.reduce((s, w) => s + w.minutes, 0);
  const status = capacityStatus({ dueMinutes: minutesDueBy(ctx.open, week), freeMinutes: freeMinutes * 3.5, assessments: due.length });
  const lines = due.slice(0, 6).map((t) => `• ${formatShortDate(t.deadline!)}  ${t.title}${t.course ? ` (${t.course})` : ""} · ${formatMinutes(t.duration_minutes)}`).join("\n");
  return `Due in the next 7 days:\n${lines}${due.length > 6 ? `\n…and ${due.length - 6} more.` : ""}\n${status.headline}`;
}

async function crashReply(ctx: Context) {
  const result = await crashReplan({ tasks: ctx.tasks, events: [...ctx.events, ...ctx.tomorrowEvents], predictions: ctx.predictions });
  return `Okay — stop pushing for now. ${result.summary}\nIn the break: water, daylight or a 5-minute walk, then try the cyclic sighing exercise in Breathe.`;
}

async function statusReply() {
  const g = await getGamification();
  const next = g.achievements.filter((a) => !a.unlocked).sort((a, b) => b.percent - a.percent)[0];
  return `Level ${g.level.current.level} · ${g.level.current.name}, ${g.xpTotal} XP${g.level.next ? ` (${g.level.remaining} to ${g.level.next.name})` : ""}.\nStreak: ${g.streak.current} day${g.streak.current === 1 ? "" : "s"} (longest ${g.streak.longest}). This week: ${g.week.completed}/${g.week.target}.${next ? `\nClosest badge: ${next.label} — ${next.value}/${next.target}.` : ""}`;
}

async function snapshot(ctx: Context) {
  const readiness = await loadReadiness().catch(() => null);
  const name = ctx.profile?.display_name && ctx.profile.display_name !== "Student" ? `, ${ctx.profile.display_name.split(" ")[0]}` : "";
  const dueSoon = ctx.open.filter((t) => t.deadline && new Date(t.deadline).getTime() - ctx.now.getTime() < 48 * 36e5).length;
  const body = readiness ? ` Body: readiness ${readiness.score} (${readiness.label.toLowerCase()}).` : "";
  return `${greeting(ctx.now)}${name}. Energy ${ctx.energy}/5 (${ENERGY_LABELS[ctx.energy].toLowerCase()}).${body} ${ctx.open.length} open tasks, ${dueSoon} due within 48 hours.\n\n${nextReply(ctx)}\n\nYou can also ask: "plan my evening", "what's due", "I'm crashing", or tell me a new task.`;
}

const HELP = `I work from your tasks, calendar, energy and body data. Try:
• "what should I do now" — the best task for your energy and free time
• "plan my evening" — a timed plan you can accept with "yes"
• "what's due this week" — deadlines and whether your free time covers them
• "I'm crashing" — books a recovery break and re-plans the rest of the day
• "CHM 1321 lab report, 2h, due Friday" — adds a task
• "energy 2, focus 3, slept badly" — logs a check-in`;

export async function runIntent(intent: Intent): Promise<string> {
  if (intent === "help") return HELP;
  if (intent === "status") return statusReply();
  const ctx = await context();
  if (intent === "next") return nextReply(ctx);
  if (intent === "plan") return planReply(ctx);
  if (intent === "due") return dueReply(ctx);
  if (intent === "crash") return crashReply(ctx);
  return snapshot(ctx);
}
