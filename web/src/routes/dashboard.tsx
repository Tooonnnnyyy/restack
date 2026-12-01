/**
 * [INPUT]: depends on @tanstack/react-router, sonner, lucide-react, Button, entities, useAuth, useDashboardData,
 *          useGamification, CheckInCard/EnergyCurveChart/logCheckIn, OpenWindowsCard/energyToScore, TaskDialog,
 *          pulse model/store/recommendation, format helpers, and dashboard feature cards
 * [OUTPUT]: provides DashboardPage
 * [POS]: root authenticated Dashboard route ("/") of web/src/routes, ported 1:1 from _authed-CUAgltxX.js (function Q);
 *        composes greeting, check-in, recommendation, energy curve, momentum, schedule windows, boost, auto-scheduling,
 *        upcoming deadlines, and task creation/rescheduling modal.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Plus, Sparkles, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/data/auth";
import { entities } from "@/data/entities";
import type { AcademicTask } from "@/data/types";
import { CheckInCard, EnergyCurveChart, logCheckIn } from "@/features/checkin";
import { BoostSuggestionCard } from "@/features/dashboard/BoostSuggestionCard";
import { CheckInReminderBanner } from "@/features/dashboard/CheckInReminderBanner";
import { LowEnergyRecoveryCard } from "@/features/dashboard/LowEnergyRecoveryCard";
import { crashReplan } from "@/features/pulse/replan";
import { MomentumCard } from "@/features/dashboard/MomentumCard";
import { NextCommitmentCard } from "@/features/dashboard/NextCommitmentCard";
import { RecommendationCard, type StartRecommendationInput } from "@/features/dashboard/RecommendationCard";
import { SchedulingModeCard, type SchedulingMode } from "@/features/dashboard/SchedulingModeCard";
import { UpcomingDeadlinesCard } from "@/features/dashboard/UpcomingDeadlinesCard";
import { useGamification } from "@/features/gamification/useGamification";
import { checkInEnergy5, dueReminderWindow, hasEnergyProfile, nearestPrediction } from "@/features/pulse/model";
import {
  freeWindowsForDay,
  freeWindowsFromNow,
  rankTasks,
  type PlannedBlock,
  type RankedTask,
} from "@/features/pulse/recommendation";
import { loadDemoData } from "@/features/pulse/store";
import { energyToScore } from "@/features/schedule/timeline";
import { OpenWindowsCard } from "@/features/schedule/timelineOpenWindows";
import { TaskDialog, type TaskDialogSubmitData } from "@/features/tasks/TaskDialog";
import { useDashboardData } from "@/hooks/useDashboardData";
import { formatLongDate, formatMinutes, greeting } from "@/lib/format";

export function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const dashboard = useDashboardData();
  const { gamification, restDay } = useGamification();

  const [now] = useState(() => new Date());
  const [energy, setEnergy] = useState(3);
  const [focus, setFocus] = useState(3);
  const [reason, setReason] = useState("");
  const [skipIndex, setSkipIndex] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [recoveryDismissed, setRecoveryDismissed] = useState(false);
  const [replanning, setReplanning] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [editingTask, setEditingTask] = useState<AcademicTask | null>(null);

  useEffect(() => {
    const rated = checkInEnergy5(dashboard.checkIn);
    if (rated) {
      setEnergy(rated);
      setFocus(rated);
    }
  }, [dashboard.checkIn]);

  const todayWindows = useMemo(() => freeWindowsFromNow(dashboard.events, { now }), [dashboard.events, now]);
  const tomorrowWindows = useMemo(() => {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return freeWindowsForDay(dashboard.tomorrowEvents ?? [], tomorrow);
  }, [dashboard.tomorrowEvents, now]);

  const currentWindow = todayWindows[0] ?? null;
  const activeWindow = currentWindow ?? tomorrowWindows[0] ?? null;

  const ranked = useMemo(
    () =>
      rankTasks(
        dashboard.tasks.filter((task) => !dismissedIds.includes(task.id)),
        { energy: energy * 2, windows: currentWindow ? [currentWindow] : tomorrowWindows, predictions: dashboard.predictions, now },
      ),
    [dashboard.tasks, dismissedIds, energy, currentWindow, tomorrowWindows, dashboard.predictions, now],
  );

  const topRec = ranked.length ? ranked[skipIndex % ranked.length] : null;
  const alternatives = topRec ? ranked.filter((item) => item.task.id !== topRec.task.id).slice(0, 2) : [];
  const schedulingMode = dashboard.profile?.scheduling_mode || "suggest";
  const openTasks = dashboard.tasks.filter((task) => task.status !== "done");
  const firstName = (dashboard.profile?.display_name || user?.full_name || "there").split(" ")[0];
  const reminderWindow = dueReminderWindow(dashboard.profile, dashboard.checkIns, now);

  const scrollToCheckIn = () =>
    document.getElementById("check-in-card")?.scrollIntoView({ behavior: "smooth", block: "center" });

  const busyRanges = dashboard.events.map((event) => {
    const start = new Date(event.start_time);
    const end = new Date(event.end_time);
    return {
      startHour: start.getHours() + start.getMinutes() / 60,
      endHour: end.getHours() + end.getMinutes() / 60,
    };
  });

  const predictedScore = energyToScore(nearestPrediction(dashboard.predictions, now.getHours()));

  const handleLogCheckIn = async () => {
    setSaving(true);
    try {
      await logCheckIn({
        energy_rating: energy,
        focus_rating: focus,
        reason,
        recorded_at: new Date().toISOString(),
        source: "manual",
      });
      setReason("");
      await dashboard.refresh();
      toast.success("Check-in logged");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateTask = async (data: TaskDialogSubmitData) => {
    await entities.AcademicTask.create(data);
    await dashboard.refresh();
    toast.success("Task added");
  };

  const handleStartRecommendation = async (rec: StartRecommendationInput) => {
    const { task } = rec;
    await entities.Recommendation.create({
      task_id: task.id,
      task_title: task.title,
      match_score: rec.score ?? 0,
      explanation: rec.explanation || "",
      energy_level: energy * 2,
      available_minutes: activeWindow?.minutes ?? 0,
      task_duration_minutes: rec.sessionMinutes ?? task.duration_minutes,
      recommended_at: new Date().toISOString(),
    });
    if (task.status !== "in_progress") {
      await entities.AcademicTask.update(task.id, { status: "in_progress" });
    }
    toast.success(rec.split ? "Session added to your focus list" : "Added to your focus list");
    navigate({ to: "/tasks" });
  };

  const handleDismissRecommendation = (rec: RankedTask) => {
    setDismissedIds((ids) => [...ids, rec.task.id]);
    toast("Not now — here's another option.");
  };

  const handleSubmitTask = async (data: TaskDialogSubmitData) => {
    if (editingTask) {
      await entities.AcademicTask.update(editingTask.id, data);
      setEditingTask(null);
      await dashboard.refresh();
      toast.success("Task updated");
    } else {
      await handleCreateTask(data);
    }
  };

  const handleLoadDemoData = async () => {
    setSaving(true);
    try {
      await loadDemoData(user);
      await dashboard.refresh();
      toast.success("Demo data loaded");
    } finally {
      setSaving(false);
    }
  };

  const handleRestDay = async () => {
    const result = await restDay();
    if (result?.ok) {
      toast.success(result.message ?? "Rest day updated");
    } else {
      toast.message(result?.message ?? "Rest day updated");
    }
  };

  const handleChangeSchedulingMode = async (mode: SchedulingMode) => {
    if (!dashboard.profile?.id) return;
    await entities.UserProfile.update(dashboard.profile.id, { scheduling_mode: mode });
    await dashboard.refresh();
    toast.success(mode === "auto" ? "Auto-scheduling on" : "Suggestion mode on");
  };

  const handleApproveBlocks = async (blocks: PlannedBlock[]) => {
    setSaving(true);
    try {
      await entities.CalendarEvent.bulkCreate(
        blocks.map((block) => ({
          title: `${block.task.course ? `${block.task.course} — ` : ""}${block.task.title}`,
          event_type: "study",
          start_time: new Date(block.start).toISOString(),
          end_time: new Date(block.end).toISOString(),
          notes: "Proposed by PULSE and approved by you.",
          source: "pulse",
          task_id: block.task.id,
        })),
      );
      await dashboard.refresh();
      toast.success(`${blocks.length} study block${blocks.length === 1 ? "" : "s"} added to your calendar`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-[24px] border border-border bg-card p-5 shadow-soft sm:p-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {formatLongDate(now)}
            </p>
            <h1 className="mt-2 font-display text-[clamp(1.75rem,4vw,2.75rem)] font-bold leading-tight text-primary">
              {greeting(now)}, {firstName}.
            </h1>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              {openTasks.length
                ? `${openTasks.length} task${openTasks.length === 1 ? "" : "s"} in play. ${activeWindow ? `${formatMinutes(activeWindow.minutes)} before ${activeWindow.until || "the end of your day"}.` : "No open time left today."}`
                : "Nothing on your list yet — add a task and PULSE will match it to your energy."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                onClick={() => setDialogOpen(true)}
                className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="mr-1.5 h-4 w-4" /> Add a task
              </Button>
              {!openTasks.length && (
                <Button variant="outline" onClick={handleLoadDemoData} disabled={saving} className="rounded-xl">
                  <WandSparkles className="mr-1.5 h-4 w-4" /> Load demo data
                </Button>
              )}
            </div>
          </div>
          <div className="w-full lg:max-w-[280px]">
            <CheckInCard
              energy={energy}
              focus={focus}
              reason={reason}
              onEnergy={setEnergy}
              onFocus={setFocus}
              onReason={setReason}
              onLog={handleLogCheckIn}
              logged={Boolean(dashboard.checkIn)}
              saving={saving}
            />
          </div>
        </div>
      </section>

      {reminderWindow && <CheckInReminderBanner window={reminderWindow} onCheckIn={scrollToCheckIn} />}

      {dashboard.profile && !hasEnergyProfile(dashboard.profile) && (
        <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-soft">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-primary">Set up your energy pattern</p>
            <p className="text-xs text-muted-foreground">
              Six quick answers give PULSE a starting curve it can refine with your check-ins.
            </p>
          </div>
          <Button asChild size="sm" variant="outline" className="rounded-xl">
            <Link to="/energy-profile">Answer the questions</Link>
          </Button>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          <RecommendationCard
            rec={topRec}
            alternatives={alternatives}
            window={activeWindow}
            predictedScore={predictedScore}
            actualRating={checkInEnergy5(dashboard.checkIn)}
            onStart={handleStartRecommendation}
            onSkip={() => setSkipIndex((index) => index + 1)}
            onDismiss={() => topRec && handleDismissRecommendation(topRec)}
            onReschedule={(rec) => {
              setEditingTask(rec.task);
              setDialogOpen(true);
            }}
            onAddTask={() => setDialogOpen(true)}
          />

          {energy <= 2 && !recoveryDismissed && (
            <LowEnergyRecoveryCard
              energy={energy}
              smallestTask={[...openTasks].sort((a, b) => a.duration_minutes - b.duration_minutes)[0]}
              onStartSmall={(task) =>
                handleStartRecommendation({
                  task,
                  score: 0,
                  sessionMinutes: task.duration_minutes,
                  explanation: "A lighter task still counts today.",
                })
              }
              onDismiss={() => setRecoveryDismissed(true)}
              replanning={replanning}
              onReplan={async () => {
                setReplanning(true);
                try {
                  const result = await crashReplan({
                    tasks: dashboard.tasks,
                    events: [...dashboard.events, ...dashboard.tomorrowEvents],
                    predictions: dashboard.predictions,
                  });
                  await dashboard.refresh();
                  toast.success(result.summary, { duration: 8000 });
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Could not re-plan right now.");
                } finally {
                  setReplanning(false);
                }
              }}
            />
          )}

          <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-primary">Today's predicted energy</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Shaded bands are time you're already committed.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-lavender" /> Predicted
              </span>
            </div>
            <div className="mt-4">
              <EnergyCurveChart points={dashboard.predictions} checkIns={dashboard.checkIns} busy={busyRanges} now={now} />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Estimated personal pattern from your answers and check-ins — not a physiological measurement.
            </p>
          </section>
        </div>

        <div className="space-y-5 lg:col-span-2">
          <MomentumCard data={gamification} onRestDay={handleRestDay} busy={saving} />
          <NextCommitmentCard events={[...dashboard.events, ...(dashboard.tomorrowEvents ?? [])]} now={now} />
          <OpenWindowsCard windows={todayWindows} />
          <BoostSuggestionCard
            energy={energy}
            focus={focus}
            minutes={currentWindow?.minutes ?? 0}
            until={currentWindow?.until ?? null}
          />
          <SchedulingModeCard
            mode={schedulingMode}
            onChangeMode={handleChangeSchedulingMode}
            ranked={ranked}
            windows={todayWindows}
            onApprove={handleApproveBlocks}
            saving={saving}
          />
          <UpcomingDeadlinesCard tasks={dashboard.tasks} now={now} />
        </div>
      </div>

      <TaskDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingTask(null);
        }}
        task={editingTask}
        onSubmit={handleSubmitTask}
      />
    </div>
  );
}
