/**
 * [INPUT]: depends on Dialog/Select/Input/Label/Textarea/Button UI primitives and BOOST_CATEGORIES/BoostCategory from ./activities
 * [OUTPUT]: provides CustomActivityDialog, CustomActivityDialogProps, CustomActivityDraft
 * [POS]: custom activity creation dialog of web/src/features/boost, ported from boost-DRdCKXLA.js; feeds EnergyActivity creation on BoostPage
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { BOOST_CATEGORIES, type BoostCategory } from "./activities";

const CUSTOM_CATEGORIES: Exclude<BoostCategory, "custom">[] = [
  "movement",
  "rest",
  "food",
  "daylight",
  "sensory",
  "social",
];

export interface CustomActivityDraft {
  name: string;
  category: Exclude<BoostCategory, "custom">;
  duration_minutes: number;
  notes: string;
  is_custom: true;
}

export interface CustomActivityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (draft: CustomActivityDraft) => void;
  busy?: boolean;
}

export function CustomActivityDialog({ open, onOpenChange, onSubmit, busy }: CustomActivityDialogProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Exclude<BoostCategory, "custom">>("food");
  const [minutes, setMinutes] = useState<string>("10");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (open) {
      setName("");
      setCategory("food");
      setMinutes("10");
      setNotes("");
    }
  }, [open]);

  const handleSave = () => {
    if (!name.trim()) return;
    onSubmit({
      name: name.trim().slice(0, 60),
      category,
      duration_minutes: Math.max(1, Math.min(180, Number(minutes) || 10)),
      notes: notes.trim().slice(0, 240),
      is_custom: true,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-[20px] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Add custom activity</DialogTitle>
          <DialogDescription>
            Whatever actually helps you. It stays private to your account and joins your own comparisons.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="activity-name">Activity</Label>
            <Input
              id="activity-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. coffee, cold shower, running playlist"
              className="rounded-xl"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as Exclude<BoostCategory, "custom">)}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CUSTOM_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {BOOST_CATEGORIES[cat]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="activity-minutes">Typical minutes</Label>
              <Input
                id="activity-minutes"
                type="number"
                min="1"
                max="180"
                step="5"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                className="rounded-xl"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activity-notes">Notes (optional)</Label>
            <Textarea
              id="activity-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="When it tends to help, how you do it…"
              className="resize-none rounded-xl"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={busy || !name.trim()}
            className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
          >
            Add activity
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
