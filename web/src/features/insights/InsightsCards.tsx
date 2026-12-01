/**
 * [INPUT]: depends on lucide-react LucideIcon type, TaskFeedback from @/data/types, formatHour from @/lib/format, cn from @/lib/utils, and studyFeedback types from @/features/pulse/studyFeedback
 * [OUTPUT]: provides InsightStatCard, EnergyByTimeCard, OpenDemandCard, LearnedPatternsSection, RecentSessionsSection
 * [POS]: presentation cards of web/src/features/insights, ported from insights-BUVEDUYo.js; composed by InsightsPage
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { LucideIcon } from "lucide-react";
import type { TaskFeedback } from "@/data/types";
import { formatHour } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CompletionBand, EstimateAccuracy } from "@/features/pulse/studyFeedback";

export interface InsightStatCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  hint?: string;
}

export function InsightStatCard({ icon: Icon, label, value, hint }: InsightStatCardProps) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-4 w-4" />
        <span className="text-xs font-medium uppercase tracking-[0.12em]">{label}</span>
      </div>
      <p className="mt-3 font-display text-3xl font-bold leading-none text-primary">{value}</p>
      {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export interface EnergyTimeBucket {
  hour: number;
  avg: number;
}

export interface EnergyByTimeCardProps {
  buckets: EnergyTimeBucket[];
}

export function EnergyByTimeCard({ buckets }: EnergyByTimeCardProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="font-display text-base font-semibold text-primary">When your energy shows up</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">Average check-in energy by time of day.</p>
      {buckets.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Check in a few times to see your pattern.
        </p>
      ) : (
        <div className="mt-5 flex h-40 items-end gap-3">
          {buckets.map((bucket) => (
            <div key={bucket.hour} className="flex flex-1 flex-col items-center gap-2">
              <span className="text-xs font-semibold text-primary">{bucket.avg.toFixed(1)}</span>
              <div className="flex h-full w-full items-end">
                <div
                  className="w-full rounded-t-lg bg-gradient-to-t from-teal/70 to-lavender"
                  style={{ height: `${Math.max(8, (bucket.avg / 10) * 100)}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground">{formatHour(bucket.hour)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export interface OpenDemandRow {
  key: string;
  label: string;
  bar: string;
  count: number;
}

export interface OpenDemandCardProps {
  rows: OpenDemandRow[];
  loading: boolean;
}

export function OpenDemandCard({ rows, loading }: OpenDemandCardProps) {
  const maxCount = Math.max(1, ...rows.map((row) => row.count));
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="font-display text-base font-semibold text-primary">What's left to do</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">Open tasks by the focus they demand.</p>
      <div className="mt-5 space-y-4">
        {rows.map((row) => (
          <div key={row.key}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium text-primary">{row.label}</span>
              <span className="text-xs text-muted-foreground">{row.count} open</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface">
              <div
                className={cn("h-full rounded-full", row.bar)}
                style={{ width: `${Math.max(3, (row.count / maxCount) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      {loading && <p className="mt-4 text-xs text-muted-foreground">Loading…</p>}
    </section>
  );
}

export interface CompletionByEnergySummary {
  rows: CompletionBand[];
  enough: boolean;
  caveat: string;
}

export interface LearnedPatternsSectionProps {
  accuracy: EstimateAccuracy | null;
  completion: CompletionByEnergySummary | null;
}

export function LearnedPatternsSection({ accuracy, completion }: LearnedPatternsSectionProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="font-display text-base font-semibold text-primary">What PULSE has learned about you</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Observations from the sessions you logged — patterns in your own records, not proof of anything.
      </p>
      {!accuracy && !completion && (
        <p className="mt-3 rounded-xl bg-surface/60 px-3 py-3 text-sm text-muted-foreground">
          Log two or three sessions and PULSE will start comparing what work actually took with what it estimated.
        </p>
      )}
      {accuracy && (
        <div className="mt-3 rounded-xl border border-lavender/30 bg-lavender-tint/50 p-3">
          <p className="text-sm text-primary">{accuracy.message}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">{accuracy.caveat}</p>
        </div>
      )}
      {completion && completion.enough && (
        <div className="mt-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Completion by energy
          </p>
          <ul className="mt-2 space-y-2.5">
            {completion.rows.map((row) => (
              <li key={row.band}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium capitalize text-primary">{row.label}</span>
                  <span className="text-xs text-muted-foreground">
                    {row.done} of {row.sessions} completed
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full bg-teal"
                    style={{ width: `${Math.max(4, row.rate * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-muted-foreground">{completion.caveat}</p>
        </div>
      )}
    </section>
  );
}

export interface RecentSessionsSectionProps {
  feedback: TaskFeedback[];
}

export function RecentSessionsSection({ feedback }: RecentSessionsSectionProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="font-display text-base font-semibold text-primary">Recent sessions</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">What you told PULSE after finishing a task.</p>
      <ul className="mt-3 space-y-1">
        {feedback.length === 0 && (
          <li className="rounded-xl bg-surface/60 px-3 py-3 text-sm text-muted-foreground">
            Finish a task and log how it felt to build this history.
          </li>
        )}
        {feedback.map((item) => (
          <li key={item.id} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-surface/60">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-lavender-tint text-xs font-bold text-accent-foreground">
              {item.focus_rating ?? "–"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-primary">{item.task_title}</p>
              <p className="truncate text-xs text-muted-foreground">
                {item.course ? `${item.course} · ` : ""}
                {item.difficulty_felt?.replace("_", " ") || "as expected"}
                {item.minutes_spent ? ` · ${item.minutes_spent} min` : ""}
                {item.completed === true ? " · completed" : item.completed === false ? " · not finished" : ""}
              </p>
            </div>
            <span className="shrink-0 text-xs text-muted-foreground">
              {new Date(item.recorded_at).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
