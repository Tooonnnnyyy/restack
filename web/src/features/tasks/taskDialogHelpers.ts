/**
 * [INPUT]: depends on Demand, Priority, TaskStatus from @/data/types
 * [OUTPUT]: provides toDateTimeLocal, emptyTaskForm, TaskFormState, TaskDialogSubmitData, TaskDialogTask
 * [POS]: form state and datetime-local helpers for TaskDialog in web/src/features/tasks, ported 1:1 from
 *        TaskDialog-5FgVXbfy.js (export n = toDateTimeLocal). Used by TaskDialog.tsx and AI task dialogs.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { AcademicTask, Demand, Priority, TaskStatus } from "@/data/types";

const pad2 = (value: number) => String(value).padStart(2, "0");

/** Formats a date as YYYY-MM-DDTHH:mm for <input type="datetime-local">; empty defaults to today at 23:59. */
export function toDateTimeLocal(value?: string | number | Date | null): string {
  const date = value ? new Date(value) : new Date();
  if (!value) date.setHours(23, 59, 0, 0);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export type TaskDialogTask = Partial<AcademicTask> & {
  /** Present in original PULSE task schema; omitted in current web/src/data/types.ts. */
  category?: string | null;
};

export interface TaskFormState {
  title: string;
  course: string;
  course_name: string;
  assessment_type: string;
  description: string;
  category: string;
  cognitive_demand: Demand;
  priority: Priority;
  duration_minutes: number | string;
  deadline: string;
  status: TaskStatus;
}

export interface TaskDialogSubmitData {
  title: string;
  course: string;
  course_name: string;
  assessment_type: string;
  description: string;
  category: string;
  cognitive_demand: Demand;
  priority: Priority;
  duration_minutes: number;
  deadline: string;
  status: TaskStatus;
}

export const emptyTaskForm = (): TaskFormState => ({
  title: "",
  course: "",
  course_name: "",
  assessment_type: "assignment",
  description: "",
  category: "Writing",
  cognitive_demand: "medium",
  priority: "medium",
  duration_minutes: 45,
  deadline: toDateTimeLocal(),
  status: "todo",
});

export const taskToForm = (task: TaskDialogTask): TaskFormState => ({
  title: task.title || "",
  course: task.course || "",
  course_name: task.course_name || "",
  assessment_type: task.assessment_type || "assignment",
  description: task.description || "",
  category: task.category || "Writing",
  cognitive_demand: task.cognitive_demand || "medium",
  priority: task.priority || "medium",
  duration_minutes: task.duration_minutes ?? 45,
  deadline: toDateTimeLocal(task.deadline),
  status: task.status || "todo",
});
