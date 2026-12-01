/**
 * [INPUT]: depends on Button from @/components/ui/button, lucide-react icons, deadlineLabel/formatMinutes from @/lib/format,
 *          FreeWindow/RankedTask from @/features/pulse/recommendation, AcademicTask from @/data/types
 * [OUTPUT]: provides RecommendationCard, RecommendationCardProps, StartRecommendationInput
 * [POS]: primary recommendation card ("What should I work on now?") of web/src/features/dashboard,
 *        ported 1:1 from _authed-CUAgltxX.js (functions W, G, _e); rendered in the main column of DashboardPage.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { ArrowRight, CalendarClock, Clock, RefreshCw, Sparkles, Timer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AcademicTask } from "@/data/types";
import type { FreeWindow, RankedTask } from "@/features/pulse/recommendation";
import { deadlineLabel, formatMinutes } from "@/lib/format";

const DEMAND_LABELS: Record<string, string> = {
  low: "Light focus",
  medium: "Steady focus",
  high: "Deep focus",
};

export interface StartRecommendationInput {
  task: AcademicTask;
  score?: number;
  sessionMinutes?: number;
  split?: boolean;
  explanation?: string;
}

export interface RecommendationCardProps {
  rec: RankedTask | null;
  alternatives?: RankedTask[];
  window: FreeWindow | null;
  predictedScore: number | null;
  actualRating: number | null;
  onStart: (rec: StartRecommendationInput) => void;
  onSkip: () => void;
  onDismiss?: () => void;
  onReschedule?: (rec: RankedTask) => void;
  onAddTask: () => void;
}

function ScoreRing({ value }: { value: number }) {
  const circumference = 2 * Math.PI * 25;
  return (
    <div className="relative h-16 w-16 shrink-0">
      <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
        <circle cx="32" cy="32" r={25} fill="none" stroke="#E2E8F0" strokeWidth="5" />
        <circle
          cx="32"
          cy="32"
          r={25}
          fill="none"
          stroke="#0D9488"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${(value / 100) * circumference} ${circumference}`}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-display text-sm font-bold text-primary">
        {value}
      </span>
    </div>
  );
}

function RecommendationBadges({
  rec,
  predictedScore,
  actualRating,
}: {
  rec: RankedTask;
  predictedScore: number | null;
  actualRating: number | null;
}) {
  const { task, sessionMinutes, split } = rec;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
      <span className="inline-flex items-center gap-1 rounded-full bg-teal-tint px-2.5 py-1 font-semibold text-teal">
        <Clock className="h-3.5 w-3.5" /> {formatMinutes(sessionMinutes)}
        {split ? " session" : ""}
      </span>
      <span className="rounded-full bg-lavender-tint px-2.5 py-1 font-semibold text-accent-foreground">
        {DEMAND_LABELS[task.cognitive_demand] || "Steady focus"}
      </span>
      <span className="rounded-full bg-surface px-2.5 py-1 font-semibold text-primary">
        {deadlineLabel(task.deadline)}
      </span>
      {predictedScore != null && (
        <span className="rounded-full bg-surface px-2.5 py-1 font-semibold text-primary">
          Predicted {predictedScore}/100
        </span>
      )}
      {actualRating != null && (
        <span className="rounded-full bg-surface px-2.5 py-1 font-semibold text-primary">
          Check-in {actualRating}/5
        </span>
      )}
      {task.priority === "high" && (
        <span className="rounded-full bg-rose-600 px-2.5 py-1 font-semibold text-white">High priority</span>
      )}
    </div>
  );
}

export function RecommendationCard({
  rec,
  alternatives = [],
  window: freeWindow,
  predictedScore,
  actualRating,
  onStart,
  onSkip,
  onDismiss,
  onReschedule,
  onAddTask,
}: RecommendationCardProps) {
  if (!rec) {
    return (
      <section className="rounded-[20px] border border-border bg-card p-6 shadow-soft">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          <Sparkles className="h-4 w-4 text-lavender" /> What should I work on now?
        </div>
        <h2 className="mt-3 font-display text-xl font-bold text-primary">Nothing to match yet.</h2>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          Add a task with its deadline, priority and how much focus it needs — PULSE will match it to your energy and
          the time you actually have.
        </p>
        <Button onClick={onAddTask} className="mt-4 rounded-xl bg-primary text-primary-foreground">
          Add your first task
        </Button>
      </section>
    );
  }

  const { task, score, split } = rec;

  return (
    <section className="relative overflow-hidden rounded-[20px] border border-border bg-card p-6 shadow-soft">
      <div className="absolute -right-16 -top-16 h-40 w-40 rounded-full bg-lavender-tint/70 blur-2xl" />
      <div className="relative">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          <Sparkles className="h-4 w-4 text-lavender" /> What should I work on now?
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss this recommendation"
              className="ml-auto grid h-7 w-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-surface hover:text-primary"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="mt-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">
              {task.course ? `${task.course}${task.course_name ? ` · ${task.course_name}` : ""}` : task.category || "Course"}
            </p>
            <h2 className="mt-1 font-display text-xl font-bold leading-snug text-primary sm:text-2xl">{task.title}</h2>
            <RecommendationBadges rec={rec} predictedScore={predictedScore} actualRating={actualRating} />
            {freeWindow && (
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Timer className="h-3.5 w-3.5" />
                {formatMinutes(freeWindow.minutes)} free before {freeWindow.until || "the end of your day"}
              </p>
            )}
          </div>
          <ScoreRing value={score} />
        </div>
        <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">{rec.explanation}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button
            onClick={() => onStart(rec)}
            className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {split ? `Start a ${formatMinutes(rec.sessionMinutes)} session` : "Start this task"}
            <ArrowRight className="ml-1.5 h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            onClick={onSkip}
            className="rounded-xl text-muted-foreground hover:text-primary"
          >
            <RefreshCw className="mr-1.5 h-4 w-4" /> Show another
          </Button>
          {onReschedule && (
            <Button
              variant="ghost"
              onClick={() => onReschedule(rec)}
              className="rounded-xl text-muted-foreground hover:text-primary"
            >
              <CalendarClock className="mr-1.5 h-4 w-4" /> Reschedule
            </Button>
          )}
        </div>
        {alternatives.length > 0 && (
          <div className="mt-6 border-t border-border pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Two other options
            </p>
            <ul className="mt-2 space-y-1">
              {alternatives.map((alt) => (
                <li key={alt.task.id} className="rounded-xl px-2 py-2.5 hover:bg-surface/60">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-primary">{alt.task.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {alt.task.course ? `${alt.task.course} · ` : ""}
                        {formatMinutes(alt.sessionMinutes)} · {DEMAND_LABELS[alt.task.cognitive_demand] || "Steady"} ·{" "}
                        {deadlineLabel(alt.task.deadline)} · match {alt.score}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onStart(alt)}
                      className="shrink-0 rounded-lg text-accent-foreground hover:bg-lavender-tint"
                    >
                      Start
                    </Button>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                    {alt.explanation}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
