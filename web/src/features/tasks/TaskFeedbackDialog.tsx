/**
 * [INPUT]: depends on Dialog/Button/Input/Label/Textarea from @/components/ui/*, cn from @/lib/utils,
 *          AcademicTask from @/data/types
 * [OUTPUT]: provides TaskFeedbackDialog, TaskFeedbackDialogProps, TaskFeedbackSubmitData
 * [POS]: post-completion session feedback dialog of web/src/features/tasks, ported 1:1 from tasks-BHwGvIQ3.js
 *        (minified Le + Ie); writes ratings used to calibrate time estimates and award feedback XP.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AcademicTask } from "@/data/types";
import { cn } from "@/lib/utils";

const DIFFICULTY_LABELS = ["Much easier", "Easier", "As expected", "Harder", "Much harder"] as const;

export interface TaskFeedbackSubmitData {
  completed: boolean;
  minutes_spent: number;
  estimated_minutes: number | null;
  focus_rating: number;
  difficulty_rating: number;
  difficulty_felt: "easier" | "as_expected" | "harder";
  energy_before: number;
  energy_after: number;
  notes: string;
}

export interface TaskFeedbackDialogProps {
  task: AcademicTask | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: TaskFeedbackSubmitData) => void | Promise<void>;
}

function RatingScale({
  value,
  onChange,
  label,
  low,
  high,
  tone = "lavender",
}: {
  value: number;
  onChange: (value: number) => void;
  label: string;
  low?: string;
  high?: string;
  tone?: "lavender" | "teal";
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((rating) => (
          <button
            key={rating}
            type="button"
            onClick={() => onChange(rating)}
            aria-pressed={value === rating}
            className={cn(
              "h-11 flex-1 rounded-xl border text-sm font-semibold transition-colors",
              value === rating
                ? tone === "teal"
                  ? "border-teal bg-teal-tint text-teal"
                  : "border-lavender bg-lavender-tint text-primary"
                : "border-border text-muted-foreground hover:border-lavender/60",
            )}
          >
            {rating}
          </button>
        ))}
      </div>
      {(low || high) && (
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>{low}</span>
          <span>{high}</span>
        </div>
      )}
    </div>
  );
}

export function TaskFeedbackDialog({ task, open, onOpenChange, onSubmit }: TaskFeedbackDialogProps) {
  const [completed, setCompleted] = useState(true);
  const [minutesSpent, setMinutesSpent] = useState<number | string>(45);
  const [focusRating, setFocusRating] = useState(3);
  const [difficultyRating, setDifficultyRating] = useState(3);
  const [energyWhileWorking, setEnergyWhileWorking] = useState(3);
  const [energyAfter, setEnergyAfter] = useState(5);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (open) {
      setCompleted(true);
      setMinutesSpent(task?.duration_minutes ?? 45);
      setFocusRating(3);
      setDifficultyRating(3);
      setEnergyWhileWorking(3);
      setEnergyAfter(5);
      setNotes("");
    }
  }, [open, task]);

  if (!task) return null;

  const handleSave = () => {
    const difficultyFelt: "easier" | "as_expected" | "harder" =
      difficultyRating <= 2 ? "easier" : difficultyRating >= 4 ? "harder" : "as_expected";
    onSubmit({
      completed,
      minutes_spent: Math.max(5, Number(minutesSpent) || task.duration_minutes || 30),
      estimated_minutes: task.duration_minutes ?? null,
      focus_rating: focusRating,
      difficulty_rating: difficultyRating,
      difficulty_felt: difficultyFelt,
      energy_before: energyWhileWorking * 2,
      energy_after: energyAfter,
      notes: notes.trim(),
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-[20px] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">How did it go?</DialogTitle>
          <DialogDescription>
            “{task.title}” — a few answers help PULSE tune your estimates. Nothing here is shared with anyone.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label>Did you finish it?</Label>
            <div className="flex gap-1.5">
              {(
                [
                  [true, "Yes, completed"],
                  [false, "Not yet"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={String(value)}
                  type="button"
                  onClick={() => setCompleted(value)}
                  aria-pressed={completed === value}
                  className={cn(
                    "h-10 flex-1 rounded-xl border text-sm font-semibold transition-colors",
                    completed === value
                      ? "border-teal bg-teal-tint text-teal"
                      : "border-border text-muted-foreground hover:border-teal/60",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="feedback-minutes">How long did it actually take? (minutes)</Label>
            <Input
              id="feedback-minutes"
              type="number"
              min="5"
              step="5"
              value={minutesSpent}
              onChange={(e) => setMinutesSpent(e.target.value)}
            />
            {task.duration_minutes && (
              <p className="text-[11px] text-muted-foreground">You estimated {task.duration_minutes} min.</p>
            )}
          </div>

          <RatingScale
            label="Concentration (1–5)"
            value={focusRating}
            onChange={setFocusRating}
            low="Scattered"
            high="Locked in"
          />

          <RatingScale
            label="Easier or harder than expected?"
            value={difficultyRating}
            onChange={setDifficultyRating}
            low="Much easier"
            high="Much harder"
            tone="teal"
          />
          <p className="text-[11px] text-muted-foreground">{DIFFICULTY_LABELS[difficultyRating - 1]}</p>

          <RatingScale
            label="Energy while you worked (1–5)"
            value={energyWhileWorking}
            onChange={setEnergyWhileWorking}
            tone="teal"
          />

          <div className="space-y-1.5">
            <Label>Energy after — {energyAfter}/10</Label>
            <input
              type="range"
              min="1"
              max="10"
              value={energyAfter}
              onChange={(e) => setEnergyAfter(Number(e.target.value))}
              aria-label="Energy after the session"
              className="h-11 w-full cursor-pointer accent-chart-1"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="feedback-notes">Anything worth remembering?</Label>
            <Textarea
              id="feedback-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Skip
          </Button>
          <Button onClick={handleSave} className="bg-primary text-primary-foreground">
            Save feedback
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
