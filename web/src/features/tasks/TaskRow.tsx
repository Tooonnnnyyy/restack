/**
 * [INPUT]: depends on Check/Clock/CornerDownRight/Pencil/Trash2 from lucide-react, cn from @/lib/utils,
 *          formatMinutes/deadlineLabel from @/lib/format, ASSESSMENT_LABELS from @/features/pulse/workload,
 *          AcademicTask/Demand/Priority from @/data/types
 * [OUTPUT]: provides TaskRow and TaskRowProps
 * [POS]: single task list row of web/src/features/tasks, ported 1:1 from tasks-BHwGvIQ3.js (minified me);
 *        rendered inside TasksPage.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { Check, Clock, CornerDownRight, Pencil, Trash2 } from "lucide-react";
import type { AcademicTask, Demand, Priority } from "@/data/types";
import { ASSESSMENT_LABELS } from "@/features/pulse/workload";
import { deadlineLabel, formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";

const DEMAND_META: Record<Demand, { label: string; chip: string }> = {
  low: { label: "Light", chip: "bg-teal-tint text-teal" },
  medium: { label: "Steady", chip: "bg-lavender-tint text-accent-foreground" },
  high: { label: "Deep", chip: "bg-rose-50 text-rose-700" },
};

const PRIORITY_META: Record<Priority, { label: string; chip: string }> = {
  high: { label: "High priority", chip: "bg-rose-600 text-white" },
  medium: { label: "Medium", chip: "bg-surface text-muted-foreground" },
  low: { label: "Low priority", chip: "bg-surface text-muted-foreground" },
};

export interface TaskRowProps {
  task: AcademicTask;
  now?: Date;
  onComplete: (task: AcademicTask) => void;
  onEdit: (task: AcademicTask) => void;
  onDelete: (task: AcademicTask) => void;
  onReopen: (task: AcademicTask) => void;
}

export function TaskRow({ task, now = new Date(), onComplete, onEdit, onDelete, onReopen }: TaskRowProps) {
  const done = task.status === "done";
  const demandMeta = DEMAND_META[task.cognitive_demand] || DEMAND_META.medium;
  const priorityMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;

  return (
    <li className="flex items-start gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-surface/60">
      <button
        type="button"
        onClick={() => (done ? onReopen(task) : onComplete(task))}
        aria-label={done ? "Mark as not done" : "Mark as done"}
        className={cn(
          "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors",
          done ? "border-teal bg-teal text-white" : "border-border hover:border-teal",
        )}
      >
        {done && <Check className="h-3.5 w-3.5" />}
      </button>

      <div className="min-w-0 flex-1">
        <p className={cn("text-sm font-medium text-primary", done && "text-muted-foreground line-through")}>
          {task.parent_task_id && <CornerDownRight className="mr-1 inline h-3.5 w-3.5 text-muted-foreground" />}
          {task.title}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {task.course && <span className="font-medium">{task.course}</span>}
          {task.course_name && (
            <span className="hidden max-w-[170px] truncate sm:inline" title={task.course_name}>
              {task.course_name}
            </span>
          )}
          {task.assessment_type && <span>{ASSESSMENT_LABELS[task.assessment_type] || "Coursework"}</span>}
          {task.category && <span>{task.category}</span>}
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" /> {formatMinutes(task.duration_minutes)}
          </span>
          <span>{deadlineLabel(task.deadline, now)}</span>
          {task.status === "in_progress" && (
            <span className="rounded-full bg-blue-50 px-2 py-0.5 font-medium text-blue-700">In progress</span>
          )}
        </div>
      </div>

      <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
        {task.priority === "high" && (
          <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", priorityMeta.chip)}>
            {priorityMeta.label}
          </span>
        )}
        <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", demandMeta.chip)}>
          {demandMeta.label}
        </span>
      </div>

      <div className="flex shrink-0 items-center">
        <button
          type="button"
          onClick={() => onEdit(task)}
          aria-label="Edit task"
          className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-surface hover:text-primary"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(task)}
          aria-label="Delete task"
          className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-600"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
}
