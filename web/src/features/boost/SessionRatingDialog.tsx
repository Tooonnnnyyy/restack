/**
 * [INPUT]: depends on Dialog primitives from @/components/ui/dialog, Button/Label/Textarea, ENERGY_LABELS from @/features/pulse/model, cn
 * [OUTPUT]: provides SessionRatingDialog, SessionRatingDialogProps, SessionRatingSubmission, RatingActivityTarget
 * [POS]: before/after self-report dialog of web/src/features/boost, ported from boost-DRdCKXLA.js; drives ActivitySession start and completion
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ENERGY_LABELS } from "@/features/pulse/model";
import { cn } from "@/lib/utils";

/* ----------------------------------------------------------- rating row --- */
const LEVELS = [1, 2, 3, 4, 5] as const;

function RatingPicker({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <Label>{label}</Label>
        <span className="text-xs text-muted-foreground">
          {value}/5 · {ENERGY_LABELS[value]}
        </span>
      </div>
      <div className="flex gap-1.5">
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            onClick={() => onChange(level)}
            aria-pressed={value === level}
            aria-label={`${label} ${level} of 5`}
            className={cn(
              "h-10 flex-1 rounded-xl border text-sm font-semibold transition-colors",
              value === level
                ? "border-teal bg-teal-tint text-teal"
                : "border-border text-muted-foreground hover:border-teal/60",
            )}
          >
            {level}
          </button>
        ))}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- dialog --- */
export interface RatingActivityTarget {
  name: string;
}

export interface SessionRatingSubmission {
  energy: number;
  focus: number;
  notes: string;
}

export interface SessionRatingDialogProps {
  open: boolean;
  mode: "before" | "after";
  activity: RatingActivityTarget | null;
  initial?: { energy?: number; focus?: number };
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: SessionRatingSubmission) => void;
  busy?: boolean;
}

export function SessionRatingDialog({
  open,
  mode,
  activity,
  initial,
  onOpenChange,
  onSubmit,
  busy,
}: SessionRatingDialogProps) {
  const [energy, setEnergy] = useState(3);
  const [focus, setFocus] = useState(3);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (open) {
      setEnergy(initial?.energy ?? 3);
      setFocus(initial?.focus ?? 3);
      setNotes("");
    }
  }, [open, initial?.energy, initial?.focus]);

  if (!activity) return null;

  const isBefore = mode === "before";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-[20px] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            {isBefore ? "Before you start" : "How do you feel now?"}
          </DialogTitle>
          <DialogDescription>
            {isBefore
              ? `“${activity.name}” — rate yourself now so you can compare afterwards. This is your own report, not a measurement.`
              : `“${activity.name}” — rate yourself again. PULSE records what you report; it does not claim the activity caused a change.`}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-1">
          <RatingPicker label="Energy" value={energy} onChange={setEnergy} />
          <RatingPicker label="Focus" value={focus} onChange={setFocus} />
          {!isBefore && (
            <div className="space-y-1.5">
              <Label htmlFor="session-notes">Anything worth remembering? (optional)</Label>
              <Textarea
                id="session-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="e.g. felt better after 10 minutes outside"
                className="resize-none rounded-xl"
              />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">
            Cancel
          </Button>
          <Button
            onClick={() => onSubmit({ energy, focus, notes: notes.trim() })}
            disabled={busy}
            className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {isBefore ? "Start activity" : "Save follow-up"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
