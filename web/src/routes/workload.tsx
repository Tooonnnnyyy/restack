/**
 * [INPUT]: depends on react, @tanstack/react-router Link, lucide-react icons, entities, PageHeader, formatMinutes, asArray, freeWindowsForDay, @/features/pulse/workload, and @/features/workload/*
 * [OUTPUT]: provides WorkloadPage
 * [POS]: Academic workload route (/workload) of web/src/routes, ported from workload-DAG3hVBe.js
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarClock, CircleCheck, Layers, Timer, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { entities } from "@/data/entities";
import type { AcademicTask, CalendarEvent } from "@/data/types";
import { formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import { asArray } from "@/features/pulse/model";
import { freeWindowsForDay } from "@/features/pulse/recommendation";
import {
  capacityStatus,
  courseLoad,
  dailyLoad,
  deadlineClusters,
  minutesDueBy,
} from "@/features/pulse/workload";
import { DailyLoadChart } from "@/features/workload/DailyLoadChart";
import {
  CourseLoadCard,
  DueSoonSection,
  TightStretchesCard,
  WorkloadStatCard,
} from "@/features/workload/WorkloadCards";

const DAY_MS = 864e5;
const GRADED_TYPES = new Set(["assignment", "quiz", "midterm", "exam", "lab", "project", "presentation"]);

const startOfDay = (value: string | number | Date) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

export function WorkloadPage() {
  const [tasks, setTasks] = useState<AcademicTask[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [now] = useState(() => new Date());

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const start = startOfDay(new Date());
        const end = new Date(start.getTime() + 15 * DAY_MS);
        const [taskRows, eventRows] = await Promise.all([
          entities.AcademicTask.list("-created_date", 200),
          entities.CalendarEvent.filter(
            { start_time: { $gte: start.toISOString(), $lt: end.toISOString() } },
            { limit: 400, sort: "start_time" },
          ),
        ]);
        if (!active) return;
        setTasks(asArray(taskRows));
        setEvents(asArray(eventRows));
      } catch (error) {
        console.error(error);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const fourteenDays = useMemo(() => dailyLoad(tasks, { days: 14, from: now }), [tasks, now]);
  const nextSevenDays = useMemo(() => fourteenDays.slice(0, 7), [fourteenDays]);
  const dueMinutes = useMemo(() => minutesDueBy(tasks, new Date(now.getTime() + 7 * DAY_MS)), [tasks, now]);

  const freeMinutes = useMemo(() => {
    let total = 0;
    for (const row of nextSevenDays) {
      const dayEvents = events.filter((event) => startOfDay(event.start_time).getTime() === row.day.getTime());
      total += freeWindowsForDay(dayEvents, row.day, { wake: 7, sleep: 23, minMinutes: 20 }).reduce(
        (sum, window) => sum + window.minutes,
        0,
      );
    }
    return total;
  }, [events, nextSevenDays]);

  const assessmentsDue = useMemo(
    () =>
      tasks.filter(
        (task) =>
          task.status !== "done" &&
          task.deadline &&
          new Date(task.deadline).getTime() <= now.getTime() + 7 * DAY_MS &&
          task.assessment_type != null &&
          GRADED_TYPES.has(task.assessment_type),
      ).length,
    [tasks, now],
  );

  const capacity = capacityStatus({ dueMinutes, freeMinutes, assessments: assessmentsDue, days: 7 });
  const clusters = useMemo(() => deadlineClusters(tasks, { windowHours: 48 }), [tasks]);
  const courses = useMemo(() => courseLoad(tasks), [tasks]);
  const dueDays = fourteenDays.filter((row) => row.items.length > 0);
  const heaviestDay = [...fourteenDays].sort((a, b) => b.minutes - a.minutes)[0];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Academic workload"
        subtitle="What is due, when it lands, and whether the time you actually have left is enough."
        action={
          <Link
            to="/tasks"
            className="rounded-xl border border-border bg-card px-3.5 py-2 text-sm font-medium text-primary shadow-sm hover:bg-surface"
          >
            Manage tasks
          </Link>
        }
      />

      <section
        className={cn(
          "rounded-2xl border p-5 shadow-soft",
          capacity.status === "tight" ? "border-rose-200 bg-rose-50/70" : "border-border bg-card",
        )}
      >
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
              capacity.status === "tight" ? "bg-rose-100 text-rose-700" : "bg-teal-tint text-teal",
            )}
          >
            {capacity.status === "tight" ? (
              <TriangleAlert className="h-5 w-5" />
            ) : (
              <CircleCheck className="h-5 w-5" />
            )}
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-primary">{capacity.headline}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{capacity.detail}</p>
            <p className="mt-2 text-[11px] text-muted-foreground">
              A planning estimate from your own task durations and the demo calendar's free windows — not a prediction
              of grades or performance.
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        <WorkloadStatCard
          icon={CalendarClock}
          label="Next 7 days"
          value={assessmentsDue}
          hint={assessmentsDue === 1 ? "assessment due" : "assessments due"}
        />
        <WorkloadStatCard
          icon={Timer}
          label="Work due"
          value={formatMinutes(dueMinutes)}
          hint="Estimated, unfinished"
        />
        <WorkloadStatCard
          icon={CircleCheck}
          label="Free time"
          value={formatMinutes(freeMinutes)}
          hint="Gaps in your calendar"
        />
        <WorkloadStatCard
          icon={Layers}
          label="Heaviest day"
          value={heaviestDay?.minutes ? heaviestDay.day.toLocaleDateString("en-US", { weekday: "short" }) : "—"}
          hint={heaviestDay?.minutes ? formatMinutes(heaviestDay.minutes) : "Nothing scheduled"}
        />
      </div>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-primary">The next fourteen days</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Bar height is unfinished estimated work. Red marks a heavy day (3h or more).
            </p>
          </div>
          <Link to="/schedule" className="text-xs font-medium text-accent-foreground hover:underline">
            See the calendar
          </Link>
        </div>
        <div className="mt-4">
          <DailyLoadChart rows={fourteenDays} />
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-5">
        <DueSoonSection loading={loading} dueDays={dueDays} now={now} />
        <div className="space-y-5 lg:col-span-2">
          <TightStretchesCard clusters={clusters} />
          <CourseLoadCard courses={courses} />
        </div>
      </div>
    </div>
  );
}
