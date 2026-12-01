/**
 * [INPUT]: depends on entities from @/data/entities; AcademicTask, CalendarEvent, EnergyCheckIn from @/data/types;
 *          needsCrisisSupport from @/features/ai/safety; searchSelfCare from @/features/ai/localModel;
 *          nanoReply from @/features/ai/nano; CRISIS_LINES from @/features/breathe/library;
 *          checkInEnergy5, ENERGY_LABELS from @/features/pulse/model;
 *          freeWindowsFromNow, planBlocks, rankTasks from @/features/pulse/recommendation;
 *          formatMinutes, formatShortDate, formatTime from @/lib/format; parsers and types from ./
 * [OUTPUT]: provides companionReply({ data }) -> Promise<CompanionBrainResponse>
 * [POS]: on-device intelligence module of web/src/features/companion, replacing Base44 server function K from
 *        companion-DLinXCfV.js with the exact same request/response contract. Runs 100% on-device.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { entities } from "@/data/entities";
import type { AcademicTask, CalendarEvent, EnergyCheckIn } from "@/data/types";
import { searchSelfCare } from "@/features/ai/localModel";
import { nanoReply } from "@/features/ai/nano";
import { needsCrisisSupport } from "@/features/ai/safety";
import { CRISIS_LINES } from "@/features/breathe/library";
import { checkInEnergy5, ENERGY_LABELS, type PredictionRow } from "@/features/pulse/model";
import { freeWindowsFromNow, planBlocks, rankTasks, type FreeWindow } from "@/features/pulse/recommendation";
import { formatMinutes, formatShortDate, formatTime } from "@/lib/format";
import {
  extractDurationMinutes,
  extractExclusionSubject,
  isPlanningQuestion,
  isRecommendationQuestion,
  isWellbeingMessage,
  parseBreakdownIntent,
  parseCheckInIntent,
  parseTaskIntent,
} from "./parsers";
import type { CompanionBrainInput, CompanionBrainRequest, CompanionBrainResponse } from "./types";

const NANO_SYSTEM_PROMPT =
  "You are PULSE Companion, a warm, supportive university study companion. Reply in 2-3 concise sentences. Use only the exact facts, tasks, windows, and resource titles provided — never invent tasks, deadlines, or events. Never give medical, diagnostic, or clinical advice.";

interface GroundedContext {
  now: Date;
  tasks: AcademicTask[];
  events: CalendarEvent[];
  checkIn: EnergyCheckIn | null;
  predictions: PredictionRow[];
  freeWindows: FreeWindow[];
}

async function resolveContext(data: CompanionBrainInput): Promise<GroundedContext> {
  const now = data.nowIso ? new Date(data.nowIso) : new Date();
  const [tasks, events, latestCheckIn] = await Promise.all([
    data.tasks ? Promise.resolve(data.tasks) : entities.AcademicTask.list("-deadline", 100).catch(() => []),
    data.events ? Promise.resolve(data.events) : entities.CalendarEvent.list("start_time", 100).catch(() => []),
    data.checkIn !== undefined
      ? Promise.resolve(data.checkIn)
      : entities.EnergyCheckIn.list("-recorded_at", 1)
          .then((rows) => rows[0] ?? null)
          .catch(() => null),
  ]);

  const freeWindows = data.freeWindows ?? freeWindowsFromNow(events, { now });
  return {
    now,
    tasks,
    events,
    checkIn: latestCheckIn,
    predictions: data.predictions ?? [],
    freeWindows,
  };
}

function buildCrisisReply(): string {
  const lines = CRISIS_LINES.map((line) => `• ${line.label}: ${line.detail}`).join("\n");
  return [
    "I'm really glad you reached out. You don't have to carry this alone, and there are free, confidential people you can talk to right now:",
    lines,
    "If you feel unsafe in this moment, please call 911 or go to your nearest emergency room.",
  ].join("\n\n");
}

async function phraseWithNano(
  userMessage: string,
  templateReply: string,
  requiredTitles: string[] = [],
): Promise<string> {
  try {
    const prompt = [
      `Student message: "${userMessage}"`,
      `Grounded draft reply (keep every fact accurate and do not invent anything):`,
      templateReply,
      requiredTitles.length ? `Make sure to mention these self-care resource titles by name: ${requiredTitles.join(", ")}.` : "",
      "Rewrite warmly in 2-3 sentences as a supportive study companion.",
    ]
      .filter(Boolean)
      .join("\n");

    const generated = await nanoReply(NANO_SYSTEM_PROMPT, prompt);
    if (!generated) return templateReply;

    const missingTitles = requiredTitles.filter((title) => !generated.toLowerCase().includes(title.toLowerCase()));
    if (missingTitles.length) {
      return `${generated} You can also try ${missingTitles.join(" or ")} in PULSE Breathe.`;
    }
    return generated;
  } catch {
    return templateReply;
  }
}

function buildTaskRecommendationSentence(
  ctx: GroundedContext,
  energy5: number,
  explicitMinutes: number | null,
  excludeSubject: string | null,
): string {
  const openTasks = ctx.tasks.filter((t) => {
    if (t.status === "done") return false;
    if (!excludeSubject) return true;
    const hay = `${t.title} ${t.course ?? ""} ${t.course_name ?? ""}`.toLowerCase();
    return !hay.includes(excludeSubject);
  });

  if (!openTasks.length) {
    return excludeSubject
      ? `You don't have any other open tasks besides ${excludeSubject} right now. You could take a short recharge break or describe a lighter task to add.`
      : "You don't have any open tasks saved right now. Describe a task and I'll draft it for you.";
  }

  const effectiveWindows: FreeWindow[] = explicitMinutes
    ? [{ start: ctx.now, end: new Date(ctx.now.getTime() + explicitMinutes * 6e4), minutes: explicitMinutes, until: null }]
    : ctx.freeWindows.length
      ? ctx.freeWindows.slice(0, 1)
      : [{ start: ctx.now, end: new Date(ctx.now.getTime() + 45 * 6e4), minutes: 45, until: null }];

  const ranked = rankTasks(openTasks, {
    energy: energy5 * 2,
    windows: effectiveWindows,
    predictions: ctx.predictions,
    now: ctx.now,
  });

  const best = ranked[0];
  if (!best) {
    return "Your next free slot looks too short for a focused study block right now — a quick reset or organizing notes could work well.";
  }

  const courseTag = best.task.course ? ` (${best.task.course})` : "";
  const sessionNote = best.split
    ? `a ${formatMinutes(best.sessionMinutes)} first chunk of "${best.task.title}"${courseTag}`
    : `"${best.task.title}"${courseTag} (${formatMinutes(best.task.duration_minutes)})`;

  const windowNote = explicitMinutes
    ? `With ${formatMinutes(explicitMinutes)} available`
    : ctx.freeWindows[0]
      ? `In your ${formatMinutes(ctx.freeWindows[0].minutes)} window from ${formatTime(ctx.freeWindows[0].start)}`
      : "Right now";

  return `${windowNote} at ${ENERGY_LABELS[energy5]?.toLowerCase() ?? "steady"} energy (${energy5}/5), your best match is ${sessionNote}. ${best.explanation}`;
}

function buildPlanReply(ctx: GroundedContext): string {
  const open = ctx.tasks
    .filter((t) => t.status !== "done")
    .sort((a, b) => {
      const da = a.deadline ? new Date(a.deadline).getTime() : Number.MAX_SAFE_INTEGER;
      const db = b.deadline ? new Date(b.deadline).getTime() : Number.MAX_SAFE_INTEGER;
      return da - db;
    });

  if (!open.length) {
    return "You don't have any open tasks in PULSE yet. Tell me what's coming up over the next few days and I'll draft them so we can plan them out.";
  }

  const horizonEnd = new Date(ctx.now.getTime() + 3 * 24 * 36e5);
  const dueSoon = open.filter((t) => t.deadline && new Date(t.deadline) <= horizonEnd);
  const focusList = (dueSoon.length ? dueSoon : open).slice(0, 3);
  const summary = focusList
    .map((t) => `${t.title}${t.course ? ` (${t.course})` : ""}${t.deadline ? ` due ${formatShortDate(t.deadline)}` : ""}, ${formatMinutes(t.duration_minutes)}`)
    .join("; ");

  const energy5 = checkInEnergy5(ctx.checkIn) ?? 3;
  const ranked = rankTasks(open, { energy: energy5 * 2, windows: ctx.freeWindows, predictions: ctx.predictions, now: ctx.now });
  const blocks = planBlocks(ranked, ctx.freeWindows, 2);

  if (blocks.length) {
    const firstBlock = blocks[0];
    return `Here is what's at the front of your queue: ${summary}. Today, start with ${formatMinutes(firstBlock.minutes)} on "${firstBlock.task.title}" at ${formatTime(firstBlock.start)}, then chip away at the next deadline in smaller sessions.`;
  }

  return `Here is what's coming up first: ${summary}. There isn't a free window left on today's calendar, so aim to tackle "${focusList[0].title}" during your strongest energy block tomorrow.`;
}

/**
 * On-device replacement for PULSE Companion server function K.
 * Contract: ({ data }) => Promise<{ reply, task?, subtasks?, checkIn?, missing?, targetTaskId? }>.
 */
export async function companionReply({ data }: CompanionBrainRequest): Promise<CompanionBrainResponse> {
  const message = String(data.message ?? "").trim();

  // 1. Crisis guardrail always runs first — warm verified lines, zero drafts, never delegated to Nano.
  if (needsCrisisSupport(message)) {
    return { reply: buildCrisisReply() };
  }

  const ctx = await resolveContext(data);
  const currentEnergy5 = checkInEnergy5(ctx.checkIn) ?? 3;

  // 2a. Breakdown intent (turns an existing or described task into subtasks).
  const breakdown = parseBreakdownIntent(message, ctx.tasks, ctx.now);
  if (breakdown) {
    const { task, subtasks, missing, targetTaskId } = breakdown;
    const missingNote = missing.length
      ? ` I filled in defaults for ${missing.join(", ")} so you can adjust them after saving.`
      : "";
    const templateReply = targetTaskId
      ? `I broke "${task.title}" into ${subtasks.length} smaller steps so it's easier to start. Review the card below and confirm when you're ready to save them.`
      : `I drafted "${task.title}" with ${subtasks.length} concrete steps (${formatMinutes(task.duration_minutes)} total).${missingNote} Confirm the card below to add it to your tasks.`;

    return {
      reply: await phraseWithNano(message, templateReply),
      task,
      subtasks,
      missing,
      targetTaskId,
    };
  }

  // 2b. Task creation intent.
  const taskIntent = parseTaskIntent(message, ctx.tasks, ctx.now);
  if (taskIntent) {
    const { task, subtasks, missing } = taskIntent;
    const coursePart = task.course ? ` for ${task.course}` : "";
    const duePart = `due ${formatShortDate(task.deadline)} at ${formatTime(task.deadline)}`;
    const missingPart = missing.length
      ? ` I used defaults for ${missing.join(", ")} — let me know if you want to tweak anything or confirm below to save.`
      : " Confirm the card below whenever you're ready to save it.";
    const templateReply = `I put together a task draft for "${task.title}"${coursePart} (${formatMinutes(task.duration_minutes)}, ${duePart}).${missingPart}`;

    return {
      reply: await phraseWithNano(message, templateReply),
      task,
      subtasks,
      missing,
    };
  }

  // 3 & 4. Check-in intent and/or wellbeing support.
  const checkIn = parseCheckInIntent(message, data.nowIso || ctx.now.toISOString());
  const wellbeing = isWellbeingMessage(message);
  const careMatches = wellbeing ? await searchSelfCare(message, 2).catch(() => []) : [];
  const careTitles = careMatches.map((m) => m.resource.title);

  const durationInMessage = extractDurationMinutes(message).minutes;
  const excludeSubject = extractExclusionSubject(message);
  const asksNext = isRecommendationQuestion(message) || Boolean(durationInMessage || excludeSubject);

  if (checkIn) {
    const parts: string[] = [
      `Got it — I drafted a check-in at energy ${checkIn.energy_rating}/5 (${ENERGY_LABELS[checkIn.energy_rating] ?? "Steady"}) and focus ${checkIn.focus_rating}/5 so you can save it below.`,
    ];

    if (asksNext) {
      parts.push(buildTaskRecommendationSentence(ctx, checkIn.energy_rating, durationInMessage, excludeSubject));
    } else if (checkIn.energy_rating <= 2 && !careTitles.length) {
      parts.push("Since your energy is low, sticking to a light task or taking a short recharge in Boost can help before pushing harder.");
    }

    if (careMatches.length) {
      const topLine = careMatches
        .map((m) => `"${m.resource.title}" (${m.resource.minutes}m)`)
        .join(" and ");
      parts.push(`For a quick reset, PULSE Breathe has ${topLine}.`);
    }

    const templateReply = parts.join(" ");
    return {
      reply: await phraseWithNano(message, templateReply, careTitles),
      checkIn,
    };
  }

  if (wellbeing) {
    const templateReply = careMatches.length
      ? `That sounds heavy to carry alongside coursework. Two practical options from PULSE Breathe are ${careMatches
          .map((m) => `"${m.resource.title}" (${m.resource.summary})`)
          .join(" and ")} Take a small step first — your tasks can wait a few minutes.`
      : "That sounds like a lot to deal with right now. Taking a short pause in PULSE Breathe or scaling back to one small step can make the next hour feel lighter.";

    return {
      reply: await phraseWithNano(message, templateReply, careTitles),
    };
  }

  // 5. Planning and task recommendation fallback, grounded in real records.
  if (isPlanningQuestion(message)) {
    const templateReply = buildPlanReply(ctx);
    return { reply: await phraseWithNano(message, templateReply) };
  }

  if (asksNext) {
    const templateReply = buildTaskRecommendationSentence(ctx, currentEnergy5, durationInMessage, excludeSubject);
    return { reply: await phraseWithNano(message, templateReply) };
  }

  // General conversational reply grounded in current state.
  const openCount = ctx.tasks.filter((t) => t.status !== "done").length;
  const nextWindow = ctx.freeWindows[0];
  const windowText = nextWindow
    ? `you have ${formatMinutes(nextWindow.minutes)} free starting at ${formatTime(nextWindow.start)}`
    : "your calendar looks full for the rest of today";
  const templateReply = openCount
    ? `You currently have ${openCount} open ${openCount === 1 ? "task" : "tasks"} and ${windowText}. Ask me what to work on right now, describe a new task, or tell me how your energy feels so I can log a check-in.`
    : `You don't have any open tasks saved yet, and ${windowText}. Describe an assignment or quiz to draft a task, or tell me how you're feeling to log an energy check-in.`;

  return { reply: await phraseWithNano(message, templateReply) };
}
