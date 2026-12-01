/**
 * [INPUT]: depends on Dialog/Button/Checkbox/Input/Label/Select/Textarea from @/components/ui/*,
 *          LoaderCircle/Sparkles/Split from lucide-react, formatMinutes from @/lib/format,
 *          TASK_CATEGORIES from @/features/pulse/recommendation, ASSESSMENT_LABELS from @/features/pulse/workload,
 *          toDateTimeLocal from ./taskDialogHelpers, suggestTaskBreakdown from ./breakdown
 * [OUTPUT]: provides AiTaskDialog, AiTaskDialogProps, AiTaskSaveData
 * [POS]: AI-assisted task creation and assignment breakdown dialog of web/src/features/tasks, ported 1:1 from
 *        tasks-BHwGvIQ3.js (minified Pe); invokes ./breakdown instead of the Base44 server function.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useState } from "react";
import { LoaderCircle, Sparkles, Split } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Demand, Priority, TaskStatus } from "@/data/types";
import { TASK_CATEGORIES } from "@/features/pulse/recommendation";
import { ASSESSMENT_LABELS } from "@/features/pulse/workload";
import { formatMinutes } from "@/lib/format";
import {
  suggestTaskBreakdown,
  type SuggestedSubtask,
  type TaskAiMode,
  type TaskBreakdownResult,
} from "./breakdown";
import { toDateTimeLocal } from "./taskDialogHelpers";

const AI_MODES = [
  { key: "classify" as const, label: "Describe a task", Icon: Sparkles },
  { key: "decompose" as const, label: "Break down an assignment", Icon: Split },
];

export interface AiTaskParentPayload {
  title: string;
  course: string;
  assessment_type: string;
  description: string;
  cognitive_demand: Demand;
  duration_minutes: number;
  deadline: string;
  status: TaskStatus;
  category: string;
  priority: Priority;
  ai_assisted: boolean;
}

export interface AiTaskSaveData {
  parent: AiTaskParentPayload;
  subtasks: SuggestedSubtask[];
}

export interface AiTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (data: AiTaskSaveData) => void | Promise<void>;
}

export function AiTaskDialog({ open, onOpenChange, onSave }: AiTaskDialogProps) {
  const [mode, setMode] = useState<TaskAiMode>("classify");
  const [description, setDescription] = useState("");
  const [title, setTitle] = useState("");
  const [course, setCourse] = useState("");
  const [deadline, setDeadline] = useState(() => toDateTimeLocal());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [suggestion, setSuggestion] = useState<TaskBreakdownResult | null>(null);
  const [cognitiveDemand, setCognitiveDemand] = useState<Demand>("medium");
  const [durationMinutes, setDurationMinutes] = useState<number | string>(45);
  const [category, setCategory] = useState("Writing");
  const [assessmentType, setAssessmentType] = useState("assignment");
  const [selectedSubtasks, setSelectedSubtasks] = useState<boolean[]>([]);

  const reset = () => {
    setMode("classify");
    setDescription("");
    setTitle("");
    setCourse("");
    setDeadline(toDateTimeLocal());
    setSuggestion(null);
    setError("");
    setAssessmentType("assignment");
    setSelectedSubtasks([]);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) reset();
    onOpenChange(nextOpen);
  };

  const handleSuggest = async () => {
    if (description.trim().length < 3) return;
    setLoading(true);
    setError("");
    try {
      const result = await suggestTaskBreakdown({
        data: { description: description.trim(), course: course.trim(), mode },
      });
      setSuggestion(result);
      setCognitiveDemand(result.cognitive_demand);
      setDurationMinutes(result.duration_minutes);
      setCategory(result.category);
      setSelectedSubtasks(result.subtasks.map(() => true));
      if (!title.trim()) {
        setTitle(description.trim().split(/[.\n]/)[0].slice(0, 90));
      }
    } catch {
      setError("PULSE couldn't suggest details just now. You can still add the task manually.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = () => {
    const subtasks = (suggestion?.subtasks || []).filter((_, index) => selectedSubtasks[index]);
    onSave({
      parent: {
        title: title.trim() || description.trim().slice(0, 90),
        course: course.trim(),
        assessment_type: assessmentType,
        description: description.trim(),
        cognitive_demand: cognitiveDemand,
        duration_minutes: Number(durationMinutes) || 45,
        deadline: new Date(deadline).toISOString(),
        status: "todo",
        category,
        priority: "medium",
        ai_assisted: true,
      },
      subtasks,
    });
    handleOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-[20px] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Add with AI</DialogTitle>
          <DialogDescription>
            Describe the work in your own words. PULSE suggests the details — nothing is saved until you approve it.
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-1.5">
          {AI_MODES.map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setMode(key);
                setSuggestion(null);
              }}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
                mode === key ? "bg-primary text-primary-foreground" : "bg-surface text-muted-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>

        <div className="space-y-3 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="ai-description">{mode === "decompose" ? "The assignment" : "What needs doing?"}</Label>
            <Textarea
              id="ai-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                mode === "decompose"
                  ? "Write a 2,000-word research paper for COG301"
                  : "Re-read the lecture notes and make a one-page summary"
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ai-course">Course</Label>
              <Input
                id="ai-course"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                placeholder="COG301"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ai-deadline">Deadline</Label>
              <Input
                id="ai-deadline"
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>
          </div>

          <Button
            onClick={handleSuggest}
            disabled={loading || description.trim().length < 3}
            variant="outline"
            className="w-full rounded-xl"
          >
            {loading ? (
              <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="mr-1.5 h-4 w-4" />
            )}
            {loading ? "Thinking…" : suggestion ? "Suggest again" : "Suggest details"}
          </Button>

          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
        </div>

        {suggestion && (
          <div className="space-y-3 rounded-2xl border border-border bg-surface/40 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Review before saving
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="ai-title">Task title</Label>
              <Input id="ai-title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Cognitive demand</Label>
                <Select value={cognitiveDemand} onValueChange={(value) => setCognitiveDemand(value as Demand)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ai-minutes">Minutes</Label>
                <Input
                  id="ai-minutes"
                  type="number"
                  min="5"
                  step="5"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_CATEGORIES.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Assessment</Label>
                <Select value={assessmentType} onValueChange={setAssessmentType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(ASSESSMENT_LABELS).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {suggestion.subtasks.length > 0 && (
              <div className="space-y-2">
                <Label>Suggested breakdown</Label>
                <ul className="space-y-1.5">
                  {suggestion.subtasks.map((subtask, index) => (
                    <li key={subtask.title} className="flex items-start gap-2 rounded-xl bg-card px-2.5 py-2">
                      <Checkbox
                        checked={selectedSubtasks[index]}
                        onCheckedChange={(checked) =>
                          setSelectedSubtasks((prev) => prev.map((value, i) => (i === index ? Boolean(checked) : value)))
                        }
                        aria-label={`Include ${subtask.title}`}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-primary">{subtask.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatMinutes(subtask.duration_minutes)} · {subtask.cognitive_demand} demand
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-muted-foreground">
                  Checked steps are created as their own tasks, so PULSE can schedule them separately.
                </p>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!suggestion} className="bg-primary text-primary-foreground">
            {selectedSubtasks.filter(Boolean).length > 0 ? "Save task and steps" : "Save task"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
