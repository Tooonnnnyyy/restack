/**
 * [INPUT]: depends on AcademicTask, Demand, Priority from @/data/types; clamp from @/features/pulse/model;
 *          draft types from ./types
 * [OUTPUT]: provides parseTaskIntent, parseCheckInIntent, parseBreakdownIntent, extractDurationMinutes,
 *           extractExclusionSubject, isWellbeingMessage, isRecommendationQuestion, isPlanningQuestion
 * [POS]: deterministic NLP parser module of web/src/features/companion; extracts structured task drafts, subtasks,
 *        and energy check-in drafts purely on-device for brain.ts.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { AcademicTask, Demand, Priority } from "@/data/types";
import { clamp } from "@/features/pulse/model";
import type { CheckInDraft, SubtaskDraft, TaskDraft } from "./types";

/* ----------------------------------------------------------- constants --- */
const MONTH_INDEX: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

const WEEKDAY_INDEX: Record<string, number> = {
  sunday: 0, sun: 0,
  monday: 1, mon: 1,
  tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thur: 4, thurs: 4,
  friday: 5, fri: 5,
  saturday: 6, sat: 6,
};

const COURSE_CODE_BLOCKLIST = new Set([
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "SEPT", "OCT", "NOV", "DEC",
  "MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN",
  "MIN", "MINS", "HRS", "HR", "AM", "PM", "DUE", "FOR", "THE", "AND", "DAY", "DAYS",
]);

const WORD_NUMBERS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
  fifteen: 15, twenty: 20, thirty: 30, forty: 40, "forty-five": 45, "forty five": 45, sixty: 60, ninety: 90,
};

/* ----------------------------------------------------------- duration --- */
export function extractDurationMinutes(text: string): { minutes: number | null; matchedText: string } {
  const lower = text.toLowerCase();

  // "1h 30m", "2 hours 15 minutes", "1 hr 30 min"
  const combo = lower.match(/\b(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\s*(?:and\s+)?(\d+)\s*(?:minutes?|mins?|m)\b/i);
  if (combo) {
    const mins = Math.round(parseFloat(combo[1]) * 60 + parseInt(combo[2], 10));
    return { minutes: clamp(mins, 15, 480), matchedText: combo[0] };
  }

  // "an hour and a half" / "hour and a half"
  const hourHalf = lower.match(/\b(?:an?\s+|one\s+)?hour\s+and\s+a\s+half\b/i);
  if (hourHalf) return { minutes: 90, matchedText: hourHalf[0] };

  // "half an hour" / "half hour"
  const halfHour = lower.match(/\bhalf\s+(?:an?\s+)?hour\b/i);
  if (halfHour) return { minutes: 30, matchedText: halfHour[0] };

  // "2h", "1.5 hours", "2 hrs"
  const numHours = lower.match(/\b(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i);
  if (numHours) {
    const mins = Math.round(parseFloat(numHours[1]) * 60);
    return { minutes: clamp(mins, 15, 480), matchedText: numHours[0] };
  }

  // "two hours", "an hour", "three hours"
  const wordHours = lower.match(/\b(a|an|one|two|three|four|five|six)\s+hours?\b/i);
  if (wordHours) {
    const count = WORD_NUMBERS[wordHours[1].toLowerCase()] ?? 1;
    return { minutes: clamp(count * 60, 15, 480), matchedText: wordHours[0] };
  }

  // "45 min", "45 minutes", "45m", "30-minute"
  const numMins = lower.match(/\b(\d+)\s*[-\s]?(?:minutes?|mins?|m)\b/i);
  if (numMins) {
    const mins = parseInt(numMins[1], 10);
    if (mins >= 5 && mins <= 480) return { minutes: clamp(mins, 15, 480), matchedText: numMins[0] };
  }

  // "thirty minutes", "forty-five minutes"
  const wordMins = lower.match(/\b(fifteen|twenty|thirty|forty[-\s]?five|sixty|ninety)\s+minutes?\b/i);
  if (wordMins) {
    const key = wordMins[1].toLowerCase().replace(/\s+/g, " ");
    const mins = WORD_NUMBERS[key] ?? 30;
    return { minutes: clamp(mins, 15, 480), matchedText: wordMins[0] };
  }

  return { minutes: null, matchedText: "" };
}

/* ----------------------------------------------------------- deadline --- */
function applyTimeOfDay(date: Date, text: string) {
  const clock = text.match(/\b(?:at|by)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (clock) {
    let hour = parseInt(clock[1], 10);
    const minute = clock[2] ? parseInt(clock[2], 10) : 0;
    const meridiem = clock[3].toLowerCase();
    if (meridiem === "pm" && hour < 12) hour += 12;
    if (meridiem === "am" && hour === 12) hour = 0;
    date.setHours(hour, minute, 0, 0);
    return;
  }
  if (/\bnoon\b/i.test(text)) {
    date.setHours(12, 0, 0, 0);
    return;
  }
  date.setHours(23, 59, 0, 0);
}

function extractDeadline(text: string, now: Date): { iso: string | null; matchedText: string } {
  const lower = text.toLowerCase();

  // Explicit ISO date: 2026-12-04
  const isoMatch = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    applyTimeOfDay(d, text);
    return { iso: d.toISOString(), matchedText: isoMatch[0] };
  }

  // Month + Day: "Nov 30", "November 30th", "Dec 4"
  const monthRegex =
    /\b(?:due\s+|by\s+|on\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\b/i;
  const monthMatch = text.match(monthRegex);
  if (monthMatch) {
    const month = MONTH_INDEX[monthMatch[1].toLowerCase()];
    const day = parseInt(monthMatch[2], 10);
    if (month !== undefined && day >= 1 && day <= 31) {
      const d = new Date(now.getFullYear(), month, day);
      applyTimeOfDay(d, text);
      if (d.getTime() < now.getTime() - 24 * 3600 * 1000) {
        d.setFullYear(d.getFullYear() + 1);
      }
      return { iso: d.toISOString(), matchedText: monthMatch[0] };
    }
  }

  // "today" / "tonight"
  const todayMatch = lower.match(/\b(?:due\s+|by\s+)?(today|tonight)\b/);
  if (todayMatch) {
    const d = new Date(now);
    applyTimeOfDay(d, text);
    return { iso: d.toISOString(), matchedText: todayMatch[0] };
  }

  // "tomorrow"
  const tomorrowMatch = lower.match(/\b(?:due\s+|by\s+)?tomorrow\b/);
  if (tomorrowMatch) {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    applyTimeOfDay(d, text);
    return { iso: d.toISOString(), matchedText: tomorrowMatch[0] };
  }

  // "in N days" / "in a couple days" / "in a few days"
  const inDays = lower.match(/\bin\s+(\d+|a\s+couple(?:\s+of)?|a\s+few)\s+days?\b/);
  if (inDays) {
    const offset = inDays[1].startsWith("a couple") ? 2 : inDays[1].startsWith("a few") ? 3 : parseInt(inDays[1], 10);
    const d = new Date(now);
    d.setDate(d.getDate() + clamp(offset || 2, 1, 60));
    applyTimeOfDay(d, text);
    return { iso: d.toISOString(), matchedText: inDays[0] };
  }

  // Weekday: "due Friday", "next Tuesday", "on Thursday"
  const weekdayMatch = lower.match(
    /\b(?:due\s+|by\s+|on\s+)?(?:(this|next)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues?|wed|thurs?|fri|sat)\b/,
  );
  if (weekdayMatch) {
    const targetDay = WEEKDAY_INDEX[weekdayMatch[2]];
    if (targetDay !== undefined) {
      let delta = (targetDay - now.getDay() + 7) % 7;
      if (delta === 0) delta = 7;
      if (weekdayMatch[1] === "next" && delta < 4) delta += 7;
      const d = new Date(now);
      d.setDate(d.getDate() + delta);
      applyTimeOfDay(d, text);
      return { iso: d.toISOString(), matchedText: weekdayMatch[0] };
    }
  }

  // "this weekend"
  const weekendMatch = lower.match(/\b(?:this\s+)?weekend\b/);
  if (weekendMatch) {
    const delta = (7 - now.getDay()) % 7 || 7;
    const d = new Date(now);
    d.setDate(d.getDate() + delta);
    applyTimeOfDay(d, text);
    return { iso: d.toISOString(), matchedText: weekendMatch[0] };
  }

  // "next week"
  const nextWeekMatch = lower.match(/\bnext\s+week\b/);
  if (nextWeekMatch) {
    const d = new Date(now);
    d.setDate(d.getDate() + 7);
    applyTimeOfDay(d, text);
    return { iso: d.toISOString(), matchedText: nextWeekMatch[0] };
  }

  return { iso: null, matchedText: "" };
}

/* ----------------------------------------------------- course & fields --- */
function extractCourse(text: string, tasks: AcademicTask[]) {
  const codeRegex = /\b([A-Za-z]{2,4})\s?(\d{3,4}[A-Za-z]?)\b/g;
  for (const match of text.matchAll(codeRegex)) {
    const dept = match[1].toUpperCase();
    if (COURSE_CODE_BLOCKLIST.has(dept)) continue;
    const normalized = `${dept} ${match[2].toUpperCase()}`;
    const existing = tasks.find(
      (t) => t.course && t.course.replace(/\s+/g, "").toUpperCase() === `${dept}${match[2].toUpperCase()}`,
    );
    return {
      course: existing?.course ?? normalized,
      course_name: existing?.course_name ?? null,
      matchedText: match[0],
    };
  }

  // Match against existing student courses by subject keyword (never invent unknown codes).
  const lower = text.toLowerCase();
  for (const task of tasks) {
    if (!task.course) continue;
    const nameWords = (task.course_name ?? "")
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length >= 5 && !["introduction", "essentials", "foundations", "human", "determinants"].includes(w));
    if (nameWords.some((w) => lower.includes(w))) {
      return { course: task.course, course_name: task.course_name ?? null, matchedText: "" };
    }
  }

  return { course: null, course_name: null, matchedText: "" };
}

function detectAssessmentAndCategory(text: string): { assessment_type: string | null; category: string | null; defaultMinutes: number } {
  const lower = text.toLowerCase();
  if (/\b(midterm|exam|final|test)\b/.test(lower)) return { assessment_type: "midterm", category: "Exam prep", defaultMinutes: 90 };
  if (/\bquiz\b/.test(lower)) return { assessment_type: "quiz", category: "Exam prep", defaultMinutes: 45 };
  if (/\b(lab\s+report|lab|experiment)\b/.test(lower)) return { assessment_type: "lab", category: "Lab", defaultMinutes: 75 };
  if (/\b(essay|paper|report|reflection|thesis|write[-\s]?up)\b/.test(lower)) return { assessment_type: "essay", category: "Writing", defaultMinutes: 90 };
  if (/\b(problem\s+set|pset|homework|worksheet|exercises)\b/.test(lower)) return { assessment_type: "assignment", category: "Problem set", defaultMinutes: 60 };
  if (/\b(presentation|slides|pitch|talk)\b/.test(lower)) return { assessment_type: "presentation", category: "Presentation", defaultMinutes: 60 };
  if (/\b(project|capstone|research)\b/.test(lower)) return { assessment_type: "project", category: "Research", defaultMinutes: 90 };
  if (/\b(read|reading|chapter|article|notes|review)\b/.test(lower)) return { assessment_type: "reading", category: "Reading", defaultMinutes: 40 };
  if (/\b(assignment|hw)\b/.test(lower)) return { assessment_type: "assignment", category: "Problem set", defaultMinutes: 60 };
  if (/\b(email|register|submit|organize|admin|form)\b/.test(lower)) return { assessment_type: "other", category: "Admin", defaultMinutes: 25 };
  return { assessment_type: null, category: null, defaultMinutes: 45 };
}

function extractCognitiveDemand(text: string): { demand: Demand; explicit: boolean } {
  const lower = text.toLowerCase();
  if (/\b(deep\s+focus|high\s+(?:demand|focus|cognitive)|really\s+hard|very\s+hard|hard|difficult|tough|intense|heavy|complex|challenging)\b/.test(lower)) {
    return { demand: "high", explicit: true };
  }
  if (/\b(light\s+focus|low\s+(?:demand|focus|energy|effort)|easy|simple|light|mindless|quick|admin)\b/.test(lower)) {
    return { demand: "low", explicit: true };
  }
  if (/\b(moderate\s+focus|medium\s+(?:demand|focus)|moderate|steady)\b/.test(lower)) {
    return { demand: "medium", explicit: true };
  }

  // Infer from task keywords.
  if (/\b(exam|midterm|final|quiz|problem\s+set|pset|lab|essay|paper|organic\s+chemistry|calculus|anatomy|proof|coding|assignment)\b/.test(lower)) {
    return { demand: "high", explicit: false };
  }
  if (/\b(organize|email|submit|format|references|bibliography|flashcards|admin|tidy)\b/.test(lower)) {
    return { demand: "low", explicit: false };
  }
  return { demand: "medium", explicit: false };
}

function extractPriority(text: string, deadlineIso: string | null, now: Date): { priority: Priority; explicit: boolean } {
  const lower = text.toLowerCase();
  if (/\b(high\s+priority|urgent|asap|critical|very\s+important|important|top\s+priority|major|worth\s+a\s+lot)\b/.test(lower)) {
    return { priority: "high", explicit: true };
  }
  if (/\b(low\s+priority|optional|whenever|no\s+rush|minor|bonus)\b/.test(lower)) {
    return { priority: "low", explicit: true };
  }
  if (/\b(medium\s+priority|normal\s+priority|moderate\s+priority)\b/.test(lower)) {
    return { priority: "medium", explicit: true };
  }

  if (deadlineIso) {
    const hours = (new Date(deadlineIso).getTime() - now.getTime()) / 36e5;
    if (hours <= 36) return { priority: "high", explicit: false };
  }
  if (/\b(exam|midterm|final)\b/.test(lower)) return { priority: "high", explicit: false };
  return { priority: "medium", explicit: false };
}

function cleanTaskTitle(raw: string, removals: string[]): string {
  let title = raw.trim();
  for (const snippet of removals) {
    if (!snippet) continue;
    const escaped = snippet.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    title = title.replace(new RegExp(escaped, "gi"), " ");
  }

  title = title
    .replace(/^(?:please\s+)?(?:can\s+you\s+|could\s+you\s+)?(?:add|create|make|schedule|log|put)\s+(?:a\s+|an\s+|this\s+)?(?:new\s+)?(?:task\s*(?:to|for|:)?\s*)?/i, "")
    .replace(/^(?:remind\s+me\s+to\s+|i\s+have\s+to\s+|i\s+need\s+to\s+|i\s+gotta\s+|i've\s+got\s+(?:a|an)\s+|i\s+have\s+(?:a|an)\s+|there(?:'s|\s+is)\s+(?:a|an)\s+)/i, "")
    .replace(/\b(?:about|around|roughly|takes?|taking|estimated|for|of\s+work)\s*$/gi, "")
    .replace(/\b(?:it(?:'s|\s+is)\s+)?(?:high|medium|low)\s+priority\b/gi, "")
    .replace(/\b(?:deep|moderate|light)\s+focus\b/gi, "")
    .replace(/\b(?:about|around|roughly)\s+(?:of\s+work)\b/gi, "")
    .replace(/\bof\s+work\b/gi, "")
    .replace(/\b(?:due|by|on|for)\s*$/gi, "")
    .replace(/^[\s,.;:\-–—]+|[\s,.;:\-–—]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  // Removing snippets can leave "lab report, about ," — trim trailing fillers and punctuation until nothing changes.
  for (let previous = ""; previous !== title; ) {
    previous = title;
    title = title
      .replace(/[\s,.;:\-–—]+$/g, "")
      .replace(/\b(?:about|around|roughly|approx(?:imately)?|takes?|taking|for|due|by|on)$/i, "")
      .trim();
  }

  if (!title) return raw.trim().slice(0, 60);
  return title.charAt(0).toUpperCase() + title.slice(1);
}

/* ----------------------------------------------------- subtasks helper --- */
function allocateSubtasks(templates: { title: string; weight: number; demand: Demand }[], totalMinutes: number): SubtaskDraft[] {
  const totalWeight = templates.reduce((sum, t) => sum + t.weight, 0);
  return templates.map((t) => ({
    title: t.title,
    duration_minutes: Math.max(15, Math.round((totalMinutes * (t.weight / totalWeight)) / 5) * 5),
    cognitive_demand: t.demand,
  }));
}

export function buildSubtasksForTitle(title: string, durationMinutes: number): SubtaskDraft[] {
  const lower = title.toLowerCase();
  const total = Math.max(45, durationMinutes);
  if (/\b(essay|paper|report|reflection|thesis)\b/.test(lower)) {
    return allocateSubtasks(
      [
        { title: "Gather sources and nail down thesis", weight: 0.25, demand: "medium" },
        { title: "Build section-by-section outline", weight: 0.2, demand: "medium" },
        { title: "Write the first rough draft", weight: 0.35, demand: "high" },
        { title: "Revise, cite and proofread", weight: 0.2, demand: "low" },
      ],
      total,
    );
  }
  if (/\b(lab|experiment)\b/.test(lower)) {
    return allocateSubtasks(
      [
        { title: "Organize observations and calculations", weight: 0.35, demand: "high" },
        { title: "Write procedure and results", weight: 0.35, demand: "medium" },
        { title: "Draft discussion and final formatting", weight: 0.3, demand: "medium" },
      ],
      total,
    );
  }
  if (/\b(exam|midterm|final|quiz|study)\b/.test(lower)) {
    return allocateSubtasks(
      [
        { title: "Map key topics and high-yield notes", weight: 0.25, demand: "medium" },
        { title: "Active recall and practice questions", weight: 0.5, demand: "high" },
        { title: "Re-test missed concepts", weight: 0.25, demand: "high" },
      ],
      total,
    );
  }
  if (/\b(problem\s+set|pset|assignment|homework)\b/.test(lower)) {
    return allocateSubtasks(
      [
        { title: "Review formulas and work through first half", weight: 0.45, demand: "high" },
        { title: "Complete remaining problems", weight: 0.4, demand: "high" },
        { title: "Double-check steps and submission format", weight: 0.15, demand: "low" },
      ],
      total,
    );
  }
  return allocateSubtasks(
    [
      { title: `Review requirements and start: ${title.slice(0, 40)}`, weight: 0.25, demand: "low" },
      { title: "Main focused work block", weight: 0.5, demand: "high" },
      { title: "Review, polish and wrap up", weight: 0.25, demand: "medium" },
    ],
    total,
  );
}

/* ----------------------------------------------------- intent parsers --- */
const BREAKDOWN_REGEX =
  /\b(break\s+(?:down|it|my|this|the)|smaller\s+steps|subtasks?|split\s+(?:up|it|my|this)|chunk\s+(?:it|my|this))\b/i;

export function parseBreakdownIntent(
  message: string,
  tasks: AcademicTask[],
  now: Date,
): { task: TaskDraft; subtasks: SubtaskDraft[]; missing: string[]; targetTaskId: string } | null {
  if (!BREAKDOWN_REGEX.test(message)) return null;

  const open = tasks.filter((t) => t.status !== "done");
  const words = message
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(
      (w) =>
        w.length >= 3 &&
        !["break", "down", "into", "smaller", "steps", "split", "chunk", "subtasks", "task", "can", "you", "help", "please", "the", "for"].includes(w),
    );

  let matched: AcademicTask | null = null;
  let bestOverlap = 0;
  for (const t of open) {
    const hay = `${t.title} ${t.course ?? ""} ${t.course_name ?? ""} ${t.assessment_type ?? ""} ${t.category ?? ""}`.toLowerCase();
    const overlap = words.filter((w) => hay.includes(w)).length;
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      matched = t;
    }
  }

  if (matched) {
    const deadline = matched.deadline ?? new Date(now.getTime() + 48 * 36e5).toISOString();
    const task: TaskDraft = {
      title: matched.title,
      course: matched.course,
      course_name: matched.course_name,
      assessment_type: matched.assessment_type,
      description: matched.description,
      cognitive_demand: matched.cognitive_demand,
      duration_minutes: matched.duration_minutes || 60,
      deadline,
      priority: matched.priority,
      category: matched.category,
    };
    return {
      task,
      subtasks: buildSubtasksForTitle(matched.title, task.duration_minutes),
      missing: [],
      targetTaskId: matched.id,
    };
  }

  // No matching task in DB: build a new task draft + subtasks from the message.
  const subject = words.length ? words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ") : "Study task";
  const deadline = extractDeadline(message, now);
  const duration = extractDurationMinutes(message);
  const course = extractCourse(message, tasks);
  const meta = detectAssessmentAndCategory(message);
  const demand = extractCognitiveDemand(message);
  const fallbackDeadline = new Date(now);
  fallbackDeadline.setDate(fallbackDeadline.getDate() + 3);
  fallbackDeadline.setHours(23, 59, 0, 0);

  const missing: string[] = [];
  if (!course.course) missing.push("course");
  if (!deadline.iso) missing.push("deadline");
  if (!duration.minutes) missing.push("duration");

  const durationMinutes = duration.minutes ?? Math.max(60, meta.defaultMinutes);
  const task: TaskDraft = {
    title: subject,
    course: course.course,
    course_name: course.course_name,
    assessment_type: meta.assessment_type,
    cognitive_demand: demand.demand,
    duration_minutes: durationMinutes,
    deadline: deadline.iso ?? fallbackDeadline.toISOString(),
    priority: extractPriority(message, deadline.iso, now).priority,
    category: meta.category,
  };

  return {
    task,
    subtasks: buildSubtasksForTitle(subject, durationMinutes),
    missing,
    targetTaskId: "",
  };
}

const TASK_ACTION_REGEX =
  /\b(add\s+(?:a\s+|an\s+)?task|create\s+(?:a\s+|an\s+)?task|new\s+task|remind\s+me\s+to|i\s+have\s+(?:a|an)\s+|i've\s+got\s+(?:a|an)\s+|i\s+need\s+to\s+(?:study|finish|write|submit|complete|do|read|prepare|work\s+on)|due\s+(?:today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next|this|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d))\b/i;

const ACADEMIC_NOUN_REGEX =
  /\b(assignment|essay|paper|quiz|midterm|exam|final|lab\s+report|lab|problem\s+set|pset|homework|project|presentation|reading|chapter|worksheet|report)\b/i;

export function parseTaskIntent(
  message: string,
  tasks: AcademicTask[],
  now: Date,
): { task: TaskDraft; subtasks: SubtaskDraft[]; missing: string[] } | null {
  const lower = message.toLowerCase();
  // Exclude pure questions like "what should I work on?" or "too tired for chemistry — what else can I do?"
  if (/\b(what\s+(?:should|else\s+can)|plan\s+the\s+next)\b/i.test(lower) && !/\b(add|create)\s+(?:a\s+)?task\b/i.test(lower)) {
    return null;
  }

  const course = extractCourse(message, tasks);
  const deadline = extractDeadline(message, now);
  const duration = extractDurationMinutes(message);

  const hasTaskSignal =
    TASK_ACTION_REGEX.test(message) ||
    (ACADEMIC_NOUN_REGEX.test(message) && Boolean(deadline.iso || duration.minutes || course.course || /\b(have|need|got|study|finish|write|prep)\b/i.test(lower)));

  if (!hasTaskSignal) return null;

  const meta = detectAssessmentAndCategory(message);
  const demand = extractCognitiveDemand(message);
  const priority = extractPriority(message, deadline.iso, now);

  const fallbackDeadline = new Date(now);
  fallbackDeadline.setDate(fallbackDeadline.getDate() + 2);
  fallbackDeadline.setHours(23, 59, 0, 0);

  const missing: string[] = [];
  if (!course.course) missing.push("course");
  if (!deadline.iso) missing.push("deadline");
  if (!duration.minutes) missing.push("duration");
  if (!priority.explicit) missing.push("priority");

  const title = cleanTaskTitle(message, [deadline.matchedText, duration.matchedText, course.matchedText]);
  const durationMinutes = duration.minutes ?? meta.defaultMinutes;

  const task: TaskDraft = {
    title,
    course: course.course,
    course_name: course.course_name,
    assessment_type: meta.assessment_type,
    cognitive_demand: demand.demand,
    duration_minutes: durationMinutes,
    deadline: deadline.iso ?? fallbackDeadline.toISOString(),
    priority: priority.priority,
    category: meta.category,
  };

  return { task, subtasks: [], missing };
}

/* ------------------------------------------------------ check-in parser --- */
const ENERGY_PATTERNS: { pattern: RegExp; score: number }[] = [
  { pattern: /\b(exhausted|burnt\s*out|burned\s*out|completely\s+drained|drained|running\s+on\s+empty|dead\s+tired|wiped(?:\s+out)?|zero\s+energy|crashed|shattered)\b/i, score: 1 },
  { pattern: /\b(tired|sleepy|low\s+energy|sluggish|groggy|fatigued|weary|beat|draggy|post[-\s]lunch\s+dip|feeling\s+low|exhausting)\b/i, score: 2 },
  { pattern: /\b(steady|okay\s+energy|feeling\s+ok(?:ay)?|alright|so-so|average\s+energy|moderate\s+energy)\b/i, score: 3 },
  { pattern: /\b(wired|good\s+energy|pretty\s+good|feeling\s+good|alert|rested|fresh|solid\s+energy|awake)\b/i, score: 4 },
  { pattern: /\b(charged|energized|great\s+energy|pumped|full\s+energy|peak\s+energy|super\s+energized)\b/i, score: 5 },
];

const FOCUS_PATTERNS: { pattern: RegExp; score: number }[] = [
  { pattern: /\b(can'?t\s+focus|cannot\s+focus|zero\s+focus|brain\s+fog|completely\s+distracted|zoned\s+out|all\s+over\s+the\s+place)\b/i, score: 1 },
  { pattern: /\b(distracted|unfocused|hard\s+to\s+(?:focus|concentrate)|foggy|scattered|restless|wired|jittery)\b/i, score: 2 },
  { pattern: /\b(okay\s+focus|decent\s+focus|steady\s+focus|moderate\s+focus)\b/i, score: 3 },
  { pattern: /\b(focused|locked\s+in|clear[-\s]?headed|sharp|concentrating)\b/i, score: 4 },
  { pattern: /\b(super\s+focused|laser\s+focused|dialed\s+in|in\s+the\s+zone|flow\s+state)\b/i, score: 5 },
];

export function parseCheckInIntent(message: string, nowIso: string): CheckInDraft | null {
  let energy: number | null = null;
  let focus: number | null = null;

  const explicitEnergy =
    message.match(/\benergy\s*(?:is|at|:|=)?\s*([1-5])(?:\s*(?:\/|out\s+of)\s*5)?\b/i) ??
    message.match(/\b([1-5])\s*(?:\/|out\s+of)\s*5\s*energy\b/i);
  if (explicitEnergy) energy = clamp(parseInt(explicitEnergy[1], 10), 1, 5);

  const explicitFocus =
    message.match(/\bfocus\s*(?:is|at|:|=)?\s*([1-5])(?:\s*(?:\/|out\s+of)\s*5)?\b/i) ??
    message.match(/\b([1-5])\s*(?:\/|out\s+of)\s*5\s*focus\b/i);
  if (explicitFocus) focus = clamp(parseInt(explicitFocus[1], 10), 1, 5);

  if (energy === null) {
    for (const item of ENERGY_PATTERNS) {
      if (item.pattern.test(message)) {
        energy = item.score;
        break;
      }
    }
  }

  if (focus === null) {
    for (const item of FOCUS_PATTERNS) {
      if (item.pattern.test(message)) {
        focus = item.score;
        break;
      }
    }
  }

  const explicitCheckInVerb = /\b(check[-\s]?in|log\s+(?:my\s+)?(?:energy|focus|mood|how\s+i\s+feel))\b/i.test(message);
  if (energy === null && focus === null && !explicitCheckInVerb) return null;

  const resolvedEnergy = energy ?? (focus !== null ? clamp(focus, 1, 5) : 3);
  const resolvedFocus = focus ?? resolvedEnergy;

  const reason = message.trim().replace(/\s+/g, " ").slice(0, 120);

  return {
    energy_rating: resolvedEnergy,
    focus_rating: resolvedFocus,
    reason,
    recorded_at: nowIso,
    source: "companion",
  };
}

/* ---------------------------------------------- question & topic probes --- */
const WELLBEING_REGEX =
  /\b(sleep|insomnia|can'?t\s+sleep|awake\s+at\s+night|stress(?:ed)?|burnout|burnt\s+out|burned\s+out|overwhelm(?:ed|ing)?|anxi(?:ety|ous)|panic|nervous|worried|heart\s+racing|can'?t\s+focus|cannot\s+focus|procrastinat(?:ing|ion)|stuck|adhd|lonely|isolated|homesick|low\s+mood|sad|depressed|hopeless|unmotivated|bad\s+grade|guilt|shame|breathe|breathing|calm\s+down)\b/i;

export const isWellbeingMessage = (message: string) => WELLBEING_REGEX.test(message);

export const isRecommendationQuestion = (message: string) =>
  /\b(what\s+(?:should|can|else\s+can)\s+i\s+(?:work\s+on|do)|what\s+next|what\s+to\s+(?:do|work\s+on)|recommend|suggest|best\s+task|right\s+now|before\s+my\s+next\s+class|have\s+\d+\s*(?:min|minutes|m|h|hours?)\s*(?:free|before))\b/i.test(
    message,
  );

export const isPlanningQuestion = (message: string) =>
  /\b(plan\s+(?:my|the|out)|next\s+(?:three|3|two|2|few)\s+days|schedule\s+my|this\s+week|what(?:'s|\s+is)\s+due|upcoming\s+deadlines)\b/i.test(
    message,
  );

/** Extracts a topic the student wants to avoid, e.g. "too tired for chemistry — what else can I do?" -> "chemistry". */
export function extractExclusionSubject(message: string): string | null {
  const match = message.match(/\b(?:too\s+\w+\s+for|skip|avoid|not|besides|other\s+than)\s+([a-z0-9\s]{3,28}?)(?:\s*[—\-–,.?!]|$|\s+what|\s+right)/i);
  if (!match) return null;
  const cleaned = match[1].trim().toLowerCase();
  return cleaned && !["now", "today", "that", "this", "work", "study", "studying"].includes(cleaned) ? cleaned : null;
}
