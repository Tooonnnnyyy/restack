/**
 * [INPUT]: depends on Dialog/Select/Input/Label/Textarea/Button from @/components/ui/*,
 *          TASK_CATEGORIES from @/features/pulse/recommendation, ASSESSMENT_LABELS from @/features/pulse/workload,
 *          form helpers from ./taskDialogHelpers
 * [OUTPUT]: provides TaskDialog, TaskDialogProps, and re-exports toDateTimeLocal, TaskDialogSubmitData, TaskDialogTask
 * [POS]: add/edit task modal of web/src/features/tasks, ported 1:1 from TaskDialog-5FgVXbfy.js (export t = TaskDialog,
 *        export n = toDateTimeLocal); used by Dashboard and Tasks pages.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Demand, Priority, TaskStatus } from "@/data/types";
import { TASK_CATEGORIES } from "@/features/pulse/recommendation";
import { ASSESSMENT_LABELS } from "@/features/pulse/workload";
import {
  emptyTaskForm,
  taskToForm,
  toDateTimeLocal,
  type TaskDialogSubmitData,
  type TaskDialogTask,
  type TaskFormState,
} from "./taskDialogHelpers";

export { toDateTimeLocal, type TaskDialogSubmitData, type TaskDialogTask };

export interface TaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: TaskDialogTask | null;
  onSubmit: (data: TaskDialogSubmitData) => void | Promise<void>;
}

export function TaskDialog({ open, onOpenChange, task, onSubmit }: TaskDialogProps) {
  const [form, setForm] = useState<TaskFormState>(emptyTaskForm);

  const setField =
    <K extends keyof TaskFormState>(field: K) =>
    (value: TaskFormState[K]) =>
      setForm((prev) => ({ ...prev, [field]: value }));

  useEffect(() => {
    if (open) {
      setForm(task ? taskToForm(task) : emptyTaskForm());
    }
  }, [open, task]);

  const handleSave = () => {
    if (!form.title.trim()) return;
    onSubmit({
      title: form.title.trim(),
      course: form.course.trim(),
      course_name: form.course_name.trim(),
      assessment_type: form.assessment_type,
      description: form.description.trim(),
      category: form.category,
      cognitive_demand: form.cognitive_demand,
      priority: form.priority,
      duration_minutes: Number(form.duration_minutes) || 45,
      deadline: new Date(form.deadline).toISOString(),
      status: form.status,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-[20px] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">{task ? "Edit task" : "Add a task"}</DialogTitle>
          <DialogDescription>
            PULSE matches this to your energy, your open time, its deadline and your priority.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="task-title">Task</Label>
            <Input
              id="task-title"
              value={form.title}
              onChange={(e) => setField("title")(e.target.value)}
              placeholder="e.g. Problem set 4 — PSY210"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-course">Course</Label>
              <Input
                id="task-course"
                value={form.course}
                onChange={(e) => setField("course")(e.target.value)}
                placeholder="PSY210"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-minutes">Minutes</Label>
              <Input
                id="task-minutes"
                type="number"
                min="5"
                step="5"
                value={form.duration_minutes}
                onChange={(e) => setField("duration_minutes")(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-course-name">Course name</Label>
              <Input
                id="task-course-name"
                value={form.course_name}
                onChange={(e) => setField("course_name")(e.target.value)}
                placeholder="Organic Chemistry I"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Assessment</Label>
              <Select value={form.assessment_type} onValueChange={setField("assessment_type")}>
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
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Cognitive demand</Label>
              <Select
                value={form.cognitive_demand}
                onValueChange={(value) => setField("cognitive_demand")(value as Demand)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low — review, admin</SelectItem>
                  <SelectItem value="medium">Medium — reading, notes</SelectItem>
                  <SelectItem value="high">High — writing, problems</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={form.priority} onValueChange={(value) => setField("priority")(value as Priority)}>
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
          </div>
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select value={form.category} onValueChange={setField("category")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TASK_CATEGORIES.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="task-deadline">Deadline</Label>
            <Input
              id="task-deadline"
              type="datetime-local"
              value={form.deadline}
              onChange={(e) => setField("deadline")(e.target.value)}
            />
          </div>
          {task && (
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(value) => setField("status")(value as TaskStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todo">To do</SelectItem>
                  <SelectItem value="in_progress">In progress</SelectItem>
                  <SelectItem value="done">Done</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="task-notes">Notes</Label>
            <Textarea
              id="task-notes"
              rows={2}
              value={form.description}
              onChange={(e) => setField("description")(e.target.value)}
              placeholder="What exactly needs doing?"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} className="bg-primary text-primary-foreground">
            {task ? "Save changes" : "Add task"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
