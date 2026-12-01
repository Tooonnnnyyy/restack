/**
 * [INPUT]: depends on lucide-react LucideIcon type, AcademicTask from @/data/types, formatMinutes/deadlineLabel from @/lib/format, cn from @/lib/utils, and workload helpers from @/features/pulse/workload
 * [OUTPUT]: provides WorkloadStatCard, DueSoonSection, TightStretchesCard, CourseLoadCard
 * [POS]: presentation cards of web/src/features/workload, ported from workload-DAG3hVBe.js; composed by WorkloadPage alongside DailyLoadChart
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { LucideIcon } from "lucide-react";
import type { AcademicTask } from "@/data/types";
import { deadlineLabel, formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ASSESSMENT_LABELS, taskKindLabel, type CourseLoad, type DayLoad } from "@/features/pulse/workload";

export interface WorkloadStatCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  hint?: string;
}

export function WorkloadStatCard({ icon: Icon, label, value, hint }: WorkloadStatCardProps) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-soft">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-4 w-4" />
        <span className="text-[11px] font-medium uppercase tracking-[0.12em]">{label}</span>
      </div>
      <p className="mt-2 font-display text-2xl font-bold leading-none text-primary">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export interface DueSoonSectionProps {
  loading: boolean;
  dueDays: DayLoad[];
  now: Date;
}

export function DueSoonSection({ loading, dueDays, now }: DueSoonSectionProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft lg:col-span-3">
      <h2 className="font-display text-base font-semibold text-primary">Due soon</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Each entry is the work still open on that deadline, with its remaining estimate.
      </p>
      {loading && <p className="py-8 text-center text-sm text-muted-foreground">Loading your workload…</p>}
      {!loading && dueDays.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Nothing due in the next two weeks. Add a task with a deadline to see it here.
        </p>
      )}
      <div className="mt-3 space-y-4">
        {dueDays.map((row) => {
          const heavy = row.minutes >= 180;
          return (
            <div key={row.day.toISOString()}>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-primary">
                  {row.day.toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "short",
                    day: "numeric",
                  })}
                </h3>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                    heavy ? "bg-rose-100 text-rose-700" : "bg-surface text-muted-foreground",
                  )}
                >
                  {formatMinutes(row.minutes)}
                  {heavy ? " · heavy" : ""}
                </span>
              </div>
              <ul className="mt-1.5 space-y-1">
                {row.items.map((task) => (
                  <li
                    key={task.id}
                    className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl px-2 py-2 hover:bg-surface/60"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-primary">{task.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {task.course ? `${task.course}${task.course_name ? ` · ${task.course_name}` : ""} · ` : ""}
                        {formatMinutes(task.duration_minutes)}
                        {task.cognitive_demand ? ` · ${task.cognitive_demand} demand` : ""}
                      </span>
                    </span>
                    {task.assessment_type && (
                      <span className="shrink-0 rounded-full bg-lavender-tint px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">
                        {ASSESSMENT_LABELS[task.assessment_type] || "Coursework"}
                      </span>
                    )}
                    {task.priority === "high" && (
                      <span className="shrink-0 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                        High
                      </span>
                    )}
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {deadlineLabel(task.deadline, now)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export interface TightStretchesCardProps {
  clusters: AcademicTask[][];
}

export function TightStretchesCard({ clusters }: TightStretchesCardProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="font-display text-base font-semibold text-primary">Tight stretches</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">Assessments landing within 48 hours of each other.</p>
      {clusters.length === 0 ? (
        <p className="mt-3 rounded-xl bg-surface/60 px-3 py-3 text-sm text-muted-foreground">
          No clusters in the next two weeks. Give yourself credit for that.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {clusters.map((cluster) => (
            <li key={cluster[0].id} className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <p className="text-xs font-semibold text-amber-900">
                {cluster.length} due within 48 hours ·{" "}
                {formatMinutes(cluster.reduce((sum, task) => sum + (Number(task.duration_minutes) || 0), 0))} of work
              </p>
              <ul className="mt-1 space-y-0.5">
                {cluster.map((task) => (
                  <li key={task.id} className="truncate text-xs text-amber-900/80">
                    {taskKindLabel(task)} · {task.course || task.title} ·{" "}
                    {task.deadline
                      ? new Date(task.deadline).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })
                      : ""}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export interface CourseLoadCardProps {
  courses: CourseLoad[];
}

export function CourseLoadCard({ courses }: CourseLoadCardProps) {
  const maxMinutes = Math.max(1, ...courses.map((row) => row.minutes));
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="font-display text-base font-semibold text-primary">Remaining by course</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">Open estimated work, all deadlines.</p>
      {courses.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No open work with a deadline.</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {courses.map((row) => (
            <li key={row.course}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="min-w-0 truncate font-medium text-primary">
                  {row.course}
                  {row.course_name && (
                    <span className="font-normal text-muted-foreground"> · {row.course_name}</span>
                  )}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{formatMinutes(row.minutes)}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full rounded-full bg-lavender"
                  style={{ width: `${Math.max(4, (row.minutes / maxMinutes) * 100)}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {row.count} open {row.count === 1 ? "task" : "tasks"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
