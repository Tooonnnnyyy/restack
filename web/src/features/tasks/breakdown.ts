/**
 * [INPUT]: depends on Demand from @/data/types, TASK_CATEGORIES from @/features/pulse/recommendation
 * [OUTPUT]: provides suggestTaskBreakdown, buildTaskBreakdown, splitIntoSteps, deterministicBreakdownProvider,
 *           and the TaskAiMode, TaskBreakdownInput, TaskBreakdownRequest, SuggestedSubtask, TaskBreakdownResult,
 *           TaskBreakdownProvider types
 * [POS]: deterministic task classification and step-breakdown engine of web/src/features/tasks, replacing the
 *        Base44 createServerFn handler in tasks-BHwGvIQ3.js behind a swappable TaskBreakdownProvider interface.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { Demand } from "@/data/types";
import { TASK_CATEGORIES } from "@/features/pulse/recommendation";

export type TaskAiMode = "classify" | "decompose";
export type TaskCategory = (typeof TASK_CATEGORIES)[number];
export type AssessmentKind =
  | "assignment"
  | "quiz"
  | "midterm"
  | "exam"
  | "lab"
  | "project"
  | "presentation"
  | "reading"
  | "other";

export interface TaskBreakdownInput {
  description: string;
  course?: string;
  mode: TaskAiMode;
}

export interface TaskBreakdownRequest {
  data: TaskBreakdownInput;
}

export interface SuggestedSubtask {
  title: string;
  duration_minutes: number;
  cognitive_demand: Demand;
}

export interface TaskBreakdownResult {
  cognitive_demand: Demand;
  duration_minutes: number;
  category: TaskCategory;
  subtasks: SuggestedSubtask[];
}

export interface TaskBreakdownProvider {
  suggest(request: TaskBreakdownRequest): Promise<TaskBreakdownResult>;
}

interface StepTemplate {
  title: string;
  weight: number;
  cognitive_demand: Demand;
}

const MIN_STEP_MINUTES = 15;
const MAX_STEP_MINUTES = 45;

const roundTo5 = (minutes: number) => Math.round(minutes / 5) * 5;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function inferClassification(text: string): { assessmentType: AssessmentKind; category: TaskCategory } {
  const lower = text.toLowerCase();

  if (/\bmidterm\b/.test(lower)) return { assessmentType: "midterm", category: "Exam prep" };
  if (/\b(final exam|exam|test prep|mock exam)\b/.test(lower)) return { assessmentType: "exam", category: "Exam prep" };
  if (/\b(quiz|flashcard|active recall|self-test|vocab)\b/.test(lower)) return { assessmentType: "quiz", category: "Exam prep" };
  if (/\b(lab|experiment|titration|protocol|wet lab|bench)\b/.test(lower)) return { assessmentType: "lab", category: "Lab" };
  if (/\b(presentation|slides?|deck|pitch|seminar talk|oral)\b/.test(lower)) {
    return { assessmentType: "presentation", category: "Presentation" };
  }
  if (/\b(problem set|pset|homework|exercises?|proofs?|equations?|coding|algorithm|debug|worksheet)\b/.test(lower)) {
    return { assessmentType: "assignment", category: "Problem set" };
  }
  if (/\b(project|capstone|prototype|portfolio|case study)\b/.test(lower)) {
    return { assessmentType: "project", category: "Research" };
  }
  if (/\b(research|literature|sources|bibliography|citations?|annotate sources|survey|data analysis)\b/.test(lower)) {
    return { assessmentType: "project", category: "Research" };
  }
  if (/\b(read|reading|chapter|textbook|article|lecture notes|notes|summary|summarize|review notes)\b/.test(lower)) {
    return { assessmentType: "reading", category: "Reading" };
  }
  if (/\b(email|register|submit|organize|syllabus|schedule|forms?|checklist|admin|pack|upload)\b/.test(lower)) {
    return { assessmentType: "other", category: "Admin" };
  }
  if (/\b(essay|paper|report|draft|write|thesis|reflection|memo|brief|outline|edit|revise)\b/.test(lower)) {
    return { assessmentType: "assignment", category: "Writing" };
  }

  return { assessmentType: "assignment", category: "Writing" };
}

function inferDurationMinutes(text: string, assessmentType: AssessmentKind, mode: TaskAiMode): number {
  const lower = text.toLowerCase();

  let explicitMinutes = 0;
  const hourMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/);
  const minMatch = lower.match(/(\d+)\s*(?:minutes?|mins?|m)\b/);
  if (hourMatch) explicitMinutes += Number(hourMatch[1]) * 60;
  if (minMatch) explicitMinutes += Number(minMatch[1]);
  if (explicitMinutes > 0) return clamp(roundTo5(explicitMinutes), 15, 360);

  const wordMatch = lower.match(/([\d,]+)\s*[-\s]?words?\b/);
  if (wordMatch) {
    const words = Number(wordMatch[1].replace(/,/g, ""));
    if (Number.isFinite(words) && words > 0) {
      return clamp(roundTo5((words / 500) * 45), 45, 240);
    }
  }

  const pageMatch = lower.match(/(\d+)\s*[-\s]?pages?\b/);
  if (pageMatch) {
    const pages = Number(pageMatch[1]);
    if (Number.isFinite(pages) && pages > 0) {
      const perPage = assessmentType === "reading" ? 6 : 25;
      return clamp(roundTo5(pages * perPage), 20, 240);
    }
  }

  const chapterMatch = lower.match(/(\d+)\s*chapters?\b/);
  if (chapterMatch) {
    const chapters = Number(chapterMatch[1]);
    if (Number.isFinite(chapters) && chapters > 0) {
      return clamp(roundTo5(chapters * 40), 30, 240);
    }
  }

  const problemMatch = lower.match(/(\d+)\s*(?:questions?|problems?|exercises?)\b/);
  if (problemMatch) {
    const count = Number(problemMatch[1]);
    if (Number.isFinite(count) && count > 0) {
      return clamp(roundTo5(count * 12), 25, 240);
    }
  }

  const defaultsByKind: Record<AssessmentKind, { classify: number; decompose: number }> = {
    assignment: { classify: 60, decompose: 120 },
    quiz: { classify: 45, decompose: 60 },
    midterm: { classify: 90, decompose: 135 },
    exam: { classify: 90, decompose: 150 },
    lab: { classify: 75, decompose: 105 },
    project: { classify: 90, decompose: 150 },
    presentation: { classify: 60, decompose: 105 },
    reading: { classify: 40, decompose: 75 },
    other: { classify: 30, decompose: 60 },
  };

  return defaultsByKind[assessmentType][mode];
}

function inferCognitiveDemand(text: string, assessmentType: AssessmentKind, category: TaskCategory): Demand {
  const lower = text.toLowerCase();

  if (/\b(organize|email|submit|upload|format|checklist|register|skim|quick|light|admin|file|sort)\b/.test(lower)) {
    return "low";
  }
  if (
    /\b(proof|derive|algorithm|implement|debug|write a|research paper|essay|problem set|midterm|final exam|lab report|analyze|synthesis)\b/.test(
      lower,
    )
  ) {
    return "high";
  }

  if (category === "Admin") return "low";
  if (category === "Problem set" || category === "Lab" || assessmentType === "midterm" || assessmentType === "exam") {
    return "high";
  }
  if (category === "Reading" || category === "Presentation" || assessmentType === "quiz") {
    return "medium";
  }
  return "medium";
}

function stepTemplatesFor(assessmentType: AssessmentKind, category: TaskCategory): StepTemplate[] {
  if (category === "Problem set") {
    return [
      { title: "Review lecture concepts and key formulas", weight: 0.18, cognitive_demand: "medium" },
      { title: "Work through the first half of the problems", weight: 0.32, cognitive_demand: "high" },
      { title: "Solve the remaining problems and edge cases", weight: 0.32, cognitive_demand: "high" },
      { title: "Check solutions, units, and final write-up", weight: 0.18, cognitive_demand: "low" },
    ];
  }

  switch (assessmentType) {
    case "lab":
      return [
        { title: "Review lab protocol, procedure, and objectives", weight: 0.2, cognitive_demand: "medium" },
        { title: "Organize raw measurements, tables, and calculations", weight: 0.28, cognitive_demand: "medium" },
        { title: "Draft results, plots, and error analysis", weight: 0.32, cognitive_demand: "high" },
        { title: "Write discussion and verify report formatting", weight: 0.2, cognitive_demand: "medium" },
      ];
    case "midterm":
    case "exam":
      return [
        { title: "Audit syllabus topics and flag weak areas", weight: 0.16, cognitive_demand: "low" },
        { title: "Condense core concepts into a one-page sheet", weight: 0.26, cognitive_demand: "medium" },
        { title: "Complete a timed set of practice questions", weight: 0.34, cognitive_demand: "high" },
        { title: "Review mistakes and re-test missed concepts", weight: 0.24, cognitive_demand: "high" },
      ];
    case "quiz":
      return [
        { title: "Skim lecture slides and key definitions", weight: 0.25, cognitive_demand: "low" },
        { title: "Run an active-recall self-quiz on core concepts", weight: 0.45, cognitive_demand: "high" },
        { title: "Re-test missed items and tricky examples", weight: 0.3, cognitive_demand: "medium" },
      ];
    case "presentation":
      return [
        { title: "Outline core thesis and slide-by-slide flow", weight: 0.22, cognitive_demand: "medium" },
        { title: "Build slides and supporting visuals", weight: 0.34, cognitive_demand: "high" },
        { title: "Write concise speaker notes and transitions", weight: 0.24, cognitive_demand: "medium" },
        { title: "Rehearse full talk once against the clock", weight: 0.2, cognitive_demand: "medium" },
      ];
    case "project":
      return [
        { title: "Clarify project scope, rubric, and milestones", weight: 0.15, cognitive_demand: "low" },
        { title: "Gather references, data, and source material", weight: 0.25, cognitive_demand: "medium" },
        { title: "Build the core analysis or deliverable", weight: 0.3, cognitive_demand: "high" },
        { title: "Refine edge cases and verify requirements", weight: 0.18, cognitive_demand: "high" },
        { title: "Polish final package and prepare submission", weight: 0.12, cognitive_demand: "low" },
      ];
    case "reading":
      return [
        { title: "Preview headings, key terms, and guiding questions", weight: 0.22, cognitive_demand: "low" },
        { title: "Read actively and annotate core passages", weight: 0.48, cognitive_demand: "medium" },
        { title: "Write a short summary in your own words", weight: 0.3, cognitive_demand: "medium" },
      ];
    case "other":
      return [
        { title: "Gather required files, links, and details", weight: 0.28, cognitive_demand: "low" },
        { title: "Complete the main checklist items", weight: 0.44, cognitive_demand: "medium" },
        { title: "Double-check requirements and submit", weight: 0.28, cognitive_demand: "low" },
      ];
    case "assignment":
    default:
      return [
        { title: "Review prompt, rubric, and required sources", weight: 0.14, cognitive_demand: "low" },
        { title: "Gather evidence and take structured notes", weight: 0.22, cognitive_demand: "medium" },
        { title: "Draft thesis and section outline", weight: 0.18, cognitive_demand: "high" },
        { title: "Write the opening and core body sections", weight: 0.26, cognitive_demand: "high" },
        { title: "Revise for clarity, citations, and formatting", weight: 0.2, cognitive_demand: "medium" },
      ];
  }
}

/** Splits a task into concrete 15-45 minute steps sized to its assessment type and total duration. */
export function splitIntoSteps({
  assessmentType,
  category,
  durationMinutes,
  course,
}: {
  assessmentType: AssessmentKind;
  category: TaskCategory;
  durationMinutes: number;
  course?: string;
}): SuggestedSubtask[] {
  const templates = stepTemplatesFor(assessmentType, category);
  const desiredCount = clamp(Math.round(durationMinutes / 30), 3, templates.length);
  const chosen = templates.slice(0, desiredCount);
  const totalWeight = chosen.reduce((sum, step) => sum + step.weight, 0) || 1;
  const coursePrefix = course?.trim() ? `${course.trim()}: ` : "";

  return chosen.map((step, index) => {
    const raw = (durationMinutes * step.weight) / totalWeight;
    const stepMinutes = clamp(roundTo5(raw), MIN_STEP_MINUTES, MAX_STEP_MINUTES);
    const title = index === 0 && coursePrefix ? `${coursePrefix}${step.title}` : step.title;
    return {
      title,
      duration_minutes: stepMinutes,
      cognitive_demand: step.cognitive_demand,
    };
  });
}

/** Deterministic rule-based implementation matching the PULSE AI task endpoint output shape. */
export function buildTaskBreakdown({ description, course, mode }: TaskBreakdownInput): TaskBreakdownResult {
  const cleaned = description.trim();
  const { assessmentType, category } = inferClassification(cleaned);
  const duration_minutes = inferDurationMinutes(cleaned, assessmentType, mode);
  const cognitive_demand = inferCognitiveDemand(cleaned, assessmentType, category);

  const shouldBreakDown = mode === "decompose" || duration_minutes >= 90;
  const subtasks = shouldBreakDown
    ? splitIntoSteps({
        assessmentType,
        category,
        durationMinutes: duration_minutes,
        course,
      })
    : [];

  return {
    cognitive_demand,
    duration_minutes,
    category,
    subtasks,
  };
}

export const deterministicBreakdownProvider: TaskBreakdownProvider = {
  async suggest({ data }) {
    return buildTaskBreakdown(data);
  },
};

export async function suggestTaskBreakdown(request: TaskBreakdownRequest): Promise<TaskBreakdownResult> {
  return deterministicBreakdownProvider.suggest(request);
}
