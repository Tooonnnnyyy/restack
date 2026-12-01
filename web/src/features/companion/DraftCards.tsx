/**
 * [INPUT]: depends on Check, X from lucide-react; Button from @/components/ui/button; cn from @/lib/utils;
 *          formatMinutes, formatShortDate, formatTime from @/lib/format; ENERGY_LABELS from @/features/pulse/model;
 *          PRIORITY_LABELS from @/features/pulse/recommendation; Demand from @/data/types; draft types from ./types
 * [OUTPUT]: provides TaskDraftCard and CheckInDraftCard
 * [POS]: confirmable draft cards of web/src/features/companion, ported 1:1 from H(), U(), W() in companion-DLinXCfV.js.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Demand } from "@/data/types";
import { ENERGY_LABELS } from "@/features/pulse/model";
import { PRIORITY_LABELS } from "@/features/pulse/recommendation";
import { formatMinutes, formatShortDate, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CheckInDraft, SubtaskDraft, TaskDraft } from "./types";

const DEMAND_LABELS: Record<Demand, string> = {
  low: "Light focus",
  medium: "Moderate focus",
  high: "Deep focus",
};

export interface TaskDraftCardProps {
  task: TaskDraft;
  subtasks?: SubtaskDraft[];
  saved: boolean;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function TaskDraftCard({ task, subtasks = [], saved, busy, onConfirm, onCancel }: TaskDraftCardProps) {
  return (
    <div className="mt-2 rounded-2xl border border-lavender/40 bg-lavender-tint/40 p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-foreground">
        {saved ? "Saved to your tasks" : "Proposed task — confirm to save"}
      </p>
      <p className="mt-1 font-display text-sm font-semibold text-primary">{task.title}</p>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        {task.course && <span className="font-semibold text-primary">{task.course}</span>}
        <span>
          {formatShortDate(task.deadline)} · {formatTime(task.deadline)}
        </span>
        <span>{formatMinutes(task.duration_minutes)}</span>
        <span>{DEMAND_LABELS[task.cognitive_demand]}</span>
        <span>{PRIORITY_LABELS[task.priority]}</span>
      </div>
      {subtasks.length > 0 && (
        <ul className="mt-2.5 space-y-1 border-t border-lavender/30 pt-2">
          {subtasks.map((step, index) => (
            <li key={`${step.title}-${index}`} className="text-[11px] text-muted-foreground">
              {index + 1}. {step.title} · {formatMinutes(step.duration_minutes)}
            </li>
          ))}
        </ul>
      )}
      {saved ? (
        <p className="mt-2.5 text-[11px] font-semibold text-teal">
          Added to your tasks. XP comes when you actually finish it.
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={onConfirm}
            disabled={busy}
            className="rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Check className="mr-1.5 h-3.5 w-3.5" />
            Save task
            {subtasks.length ? ` + ${subtasks.length} steps` : ""}
          </Button>
          <Button size="sm" variant="ghost" onClick={onCancel} disabled={busy} className="rounded-lg">
            <X className="mr-1.5 h-3.5 w-3.5" /> Not now
          </Button>
        </div>
      )}
    </div>
  );
}

function RatingBar({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-14 text-[11px] text-muted-foreground">{label}</span>
      {[1, 2, 3, 4, 5].map((step) => (
        <span key={step} className={cn("h-2.5 w-5 rounded-full", step <= value ? "bg-teal" : "bg-card")} />
      ))}
      <span className="ml-1 text-[11px] font-semibold text-primary">
        {value}/5 · {ENERGY_LABELS[value]}
      </span>
    </div>
  );
}

export interface CheckInDraftCardProps {
  checkIn: CheckInDraft;
  saved: boolean;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function CheckInDraftCard({ checkIn, saved, busy, onConfirm, onCancel }: CheckInDraftCardProps) {
  return (
    <div className="mt-2 rounded-2xl border border-teal/30 bg-teal-tint/40 p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-teal">
        {saved ? "Check-in saved" : "Proposed check-in — confirm to save"}
      </p>
      <div className="mt-2.5 space-y-1.5">
        <RatingBar value={checkIn.energy_rating} label="Energy" />
        <RatingBar value={checkIn.focus_rating} label="Focus" />
      </div>
      {checkIn.reason && <p className="mt-2 text-[11px] italic text-muted-foreground">“{checkIn.reason}”</p>}
      {saved ? (
        <p className="mt-2.5 text-[11px] font-semibold text-teal">
          Your energy timeline and recommendations now use this.
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={onConfirm}
            disabled={busy}
            className="rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Check className="mr-1.5 h-3.5 w-3.5" /> Save check-in
          </Button>
          <Button size="sm" variant="ghost" onClick={onCancel} disabled={busy} className="rounded-lg">
            <X className="mr-1.5 h-3.5 w-3.5" /> Not quite
          </Button>
        </div>
      )}
    </div>
  );
}
