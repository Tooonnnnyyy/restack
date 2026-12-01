/**
 * [INPUT]: depends on entities from @/data/entities, AcademicTask/TaskFeedback from @/data/types,
 *          PageHeader from @/components/layout/PageHeader, AlertDialog/Button/Select from @/components/ui/*,
 *          asArray from @/features/pulse/model, estimateAccuracy from @/features/pulse/studyFeedback,
 *          awardXp from @/features/gamification/xp, TaskDialog/TaskRow/AiTaskDialog/TaskFeedbackDialog from @/features/tasks/*
 * [OUTPUT]: provides TasksPage
 * [POS]: Tasks route ("/tasks") of web/src/routes, ported 1:1 from tasks-BHwGvIQ3.js (minified ze);
 *        manages task filtering, CRUD, AI step breakdown, completion feedback logging, and XP awards.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useMemo, useState } from "react";
import { Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { entities } from "@/data/entities";
import type { AcademicTask, TaskFeedback } from "@/data/types";
import { awardXp } from "@/features/gamification/xp";
import { asArray } from "@/features/pulse/model";
import { estimateAccuracy } from "@/features/pulse/studyFeedback";
import { AiTaskDialog, type AiTaskSaveData } from "@/features/tasks/AiTaskDialog";
import { TaskDialog, type TaskDialogSubmitData } from "@/features/tasks/TaskDialog";
import { TaskFeedbackDialog, type TaskFeedbackSubmitData } from "@/features/tasks/TaskFeedbackDialog";
import { TaskRow } from "@/features/tasks/TaskRow";
import { cn } from "@/lib/utils";

const STATUS_FILTERS = [
  { key: "open", label: "Open" },
  { key: "in_progress", label: "In progress" },
  { key: "done", label: "Done" },
  { key: "all", label: "All" },
] as const;

type StatusFilter = (typeof STATUS_FILTERS)[number]["key"];

export function TasksPage() {
  const [tasks, setTasks] = useState<AcademicTask[]>([]);
  const [feedback, setFeedback] = useState<TaskFeedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open");
  const [courseFilter, setCourseFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [aiDialogOpen, setAiDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<AcademicTask | null>(null);
  const [feedbackTask, setFeedbackTask] = useState<AcademicTask | null>(null);
  const [deletingTask, setDeletingTask] = useState<AcademicTask | null>(null);
  const [now] = useState(() => new Date());

  const loadData = async () => {
    const [taskRows, feedbackRows] = await Promise.all([
      entities.AcademicTask.list("-created_date", 200),
      entities.TaskFeedback.list("-recorded_at", 50),
    ]);
    setTasks(asArray(taskRows));
    setFeedback(asArray(feedbackRows));
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const courses = useMemo(
    () => [...new Set(tasks.map((task) => task.course).filter((course): course is string => Boolean(course)))].sort(),
    [tasks],
  );

  const filteredTasks = useMemo(
    () =>
      tasks
        .filter((task) => {
          if (
            (courseFilter !== "all" && task.course !== courseFilter) ||
            (priorityFilter !== "all" && (task.priority || "medium") !== priorityFilter)
          ) {
            return false;
          }
          if (statusFilter === "all") return true;
          if (statusFilter === "open") return task.status !== "done";
          return task.status === statusFilter;
        })
        .sort((a, b) =>
          statusFilter === "done"
            ? new Date(b.completed_at || 0).getTime() - new Date(a.completed_at || 0).getTime()
            : new Date(a.deadline || 0).getTime() - new Date(b.deadline || 0).getTime(),
        ),
    [tasks, statusFilter, courseFilter, priorityFilter],
  );

  const openCount = tasks.filter((task) => task.status !== "done").length;
  const doneCount = tasks.length - openCount;
  const accuracy = estimateAccuracy(feedback);

  const handleCreate = async (data: TaskDialogSubmitData) => {
    await entities.AcademicTask.create(data);
    await loadData();
    toast.success("Task added");
  };

  const handleUpdate = async (data: TaskDialogSubmitData) => {
    const target = editingTask;
    if (!target) return;
    await entities.AcademicTask.update(target.id, data);
    setEditingTask(null);
    await loadData();
    toast.success("Task updated");
  };

  const handleAiSave = async ({ parent, subtasks }: AiTaskSaveData) => {
    const created = await entities.AcademicTask.create(parent);
    if (subtasks.length) {
      await entities.AcademicTask.bulkCreate(
        subtasks.map((step) => ({
          title: step.title,
          course: parent.course,
          description: "",
          category: parent.category,
          cognitive_demand: step.cognitive_demand,
          priority: parent.priority,
          duration_minutes: step.duration_minutes,
          deadline: parent.deadline,
          status: "todo" as const,
          parent_task_id: created?.id ?? null,
          ai_assisted: true,
        })),
      );
    }
    await loadData();
    toast.success(subtasks.length ? `Task saved with ${subtasks.length} step${subtasks.length === 1 ? "" : "s"}` : "Task added");
  };

  const handleComplete = async (task: AcademicTask) => {
    const completedAt = new Date().toISOString();
    await entities.AcademicTask.update(task.id, { status: "done", completed_at: completedAt });
    setTasks((prev) => prev.map((item) => (item.id === task.id ? { ...item, status: "done", completed_at: completedAt } : item)));
    setFeedbackTask(task);
    await awardXp(task.parent_task_id ? "subtask_complete" : "task_complete", {
      sourceId: task.id,
      minutes: task.duration_minutes,
    });
  };

  const handleReopen = async (task: AcademicTask) => {
    await entities.AcademicTask.update(task.id, { status: "todo", completed_at: null });
    await loadData();
  };

  const handleFeedbackSubmit = async (data: TaskFeedbackSubmitData) => {
    const target = feedbackTask;
    if (!target) return;
    const saved = await entities.TaskFeedback.create({
      ...data,
      task_id: target.id,
      task_title: target.title,
      course: target.course || "",
      minutes_spent: data.minutes_spent ?? target.duration_minutes,
      estimated_minutes: target.duration_minutes ?? null,
      recorded_at: new Date().toISOString(),
    });
    await awardXp("feedback", { sourceId: saved?.id });
    if (data.completed !== false) {
      await awardXp("session_complete", { sourceId: saved?.id, minutes: data.minutes_spent });
    }
    toast.success("Feedback saved — PULSE will use it to tune your estimates");
    await loadData();
  };

  const handleDeleteConfirm = async () => {
    const target = deletingTask;
    if (!target) return;
    await entities.AcademicTask.delete(target.id);
    setDeletingTask(null);
    await loadData();
    toast.success("Task deleted");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tasks"
        subtitle={`${openCount} open · ${doneCount} done. Each one carries its focus, priority and deadline so PULSE can match it to your energy.`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setAiDialogOpen(true)} className="rounded-xl">
              <Sparkles className="mr-1.5 h-4 w-4" /> Add with AI
            </Button>
            <Button
              onClick={() => {
                setEditingTask(null);
                setTaskDialogOpen(true);
              }}
              className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="mr-1.5 h-4 w-4" /> New task
            </Button>
          </div>
        }
      />

      {accuracy && (
        <section className="rounded-2xl border border-lavender/30 bg-lavender-tint/50 px-4 py-3">
          <p className="text-sm text-primary">{accuracy.message}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{accuracy.caveat}</p>
        </section>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={cn(
                "h-9 rounded-full px-3.5 text-xs font-semibold transition-colors",
                statusFilter === item.key
                  ? "bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:text-primary",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="h-9 w-full rounded-full bg-card sm:w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All priorities</SelectItem>
              <SelectItem value="high">High priority</SelectItem>
              <SelectItem value="medium">Medium priority</SelectItem>
              <SelectItem value="low">Low priority</SelectItem>
            </SelectContent>
          </Select>

          {courses.length > 0 && (
            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger className="h-9 w-full rounded-full bg-card sm:w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All courses</SelectItem>
                {courses.map((course) => (
                  <SelectItem key={course} value={course}>
                    {course}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card p-2 shadow-soft sm:p-3">
        {loading && <p className="px-3 py-8 text-center text-sm text-muted-foreground">Loading your tasks…</p>}
        {!loading && filteredTasks.length === 0 && (
          <div className="px-3 py-12 text-center">
            <p className="font-display text-base font-semibold text-primary">Nothing here.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {statusFilter === "done" ? "No finished tasks yet." : "Add a task to get started."}
            </p>
          </div>
        )}
        <ul className="divide-y divide-border/70">
          {filteredTasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              now={now}
              onComplete={handleComplete}
              onReopen={handleReopen}
              onEdit={(item) => {
                setEditingTask(item);
                setTaskDialogOpen(true);
              }}
              onDelete={setDeletingTask}
            />
          ))}
        </ul>
      </section>

      <TaskDialog
        open={taskDialogOpen}
        onOpenChange={(open) => {
          setTaskDialogOpen(open);
          if (!open) setEditingTask(null);
        }}
        task={editingTask}
        onSubmit={editingTask ? handleUpdate : handleCreate}
      />

      <AiTaskDialog open={aiDialogOpen} onOpenChange={setAiDialogOpen} onSave={handleAiSave} />

      <TaskFeedbackDialog
        task={feedbackTask}
        open={!!feedbackTask}
        onOpenChange={(open) => {
          if (!open) setFeedbackTask(null);
        }}
        onSubmit={handleFeedbackSubmit}
      />

      <AlertDialog
        open={!!deletingTask}
        onOpenChange={(open) => {
          if (!open) setDeletingTask(null);
        }}
      >
        <AlertDialogContent className="rounded-[20px]">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this task?</AlertDialogTitle>
            <AlertDialogDescription>“{deletingTask?.title}” will be removed for good.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="bg-rose-600 hover:bg-rose-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
