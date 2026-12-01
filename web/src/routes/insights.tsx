/**
 * [INPUT]: depends on react, lucide-react icons, entities, PageHeader, asArray/checkInEnergy5 from @/features/pulse/model, estimateAccuracy/completionByEnergy from @/features/pulse/studyFeedback, and @/features/insights/InsightsCards
 * [OUTPUT]: provides InsightsPage
 * [POS]: Insights route (/insights) of web/src/routes, ported from insights-BUVEDUYo.js
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useMemo, useState } from "react";
import { CircleCheck, Flame, ListChecks, Zap } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { entities } from "@/data/entities";
import type { AcademicTask, EnergyCheckIn, TaskFeedback } from "@/data/types";
import { asArray, checkInEnergy5 } from "@/features/pulse/model";
import { completionByEnergy, estimateAccuracy } from "@/features/pulse/studyFeedback";
import {
  EnergyByTimeCard,
  InsightStatCard,
  LearnedPatternsSection,
  OpenDemandCard,
  RecentSessionsSection,
} from "@/features/insights/InsightsCards";

const WEEK_MS = 6048e5;

const DEMAND_BANDS = [
  { key: "high", label: "Deep focus", bar: "bg-rose-400" },
  { key: "medium", label: "Steady focus", bar: "bg-lavender" },
  { key: "low", label: "Light focus", bar: "bg-teal" },
] as const;

export function InsightsPage() {
  const [tasks, setTasks] = useState<AcademicTask[]>([]);
  const [checkIns, setCheckIns] = useState<EnergyCheckIn[]>([]);
  const [feedback, setFeedback] = useState<TaskFeedback[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [taskRows, checkInRows, feedbackRows] = await Promise.all([
          entities.AcademicTask.list("-created_date", 200),
          entities.EnergyCheckIn.list("-recorded_at", 100),
          entities.TaskFeedback.list("-recorded_at", 30),
        ]);
        if (!active) return;
        setTasks(asArray(taskRows));
        setCheckIns(asArray(checkInRows));
        setFeedback(asArray(feedbackRows));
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

  const weekAgo = Date.now() - WEEK_MS;
  const doneThisWeek = tasks.filter(
    (task) => task.status === "done" && task.completed_at && new Date(task.completed_at).getTime() >= weekAgo,
  );
  const openTasks = tasks.filter((task) => task.status !== "done");
  const deepDoneThisWeek = doneThisWeek.filter((task) => task.cognitive_demand === "high");
  const recentCheckIns = checkIns.filter((checkIn) => new Date(checkIn.recorded_at).getTime() >= weekAgo);
  const avgEnergy = recentCheckIns.length
    ? Math.round(
        (recentCheckIns.reduce((sum, checkIn) => sum + (checkInEnergy5(checkIn) ?? 0) * 2, 0) /
          recentCheckIns.length) *
          10,
      ) / 10
    : null;

  const accuracy = estimateAccuracy(feedback);
  const completion = completionByEnergy(feedback);

  const energyByBucket = useMemo(() => {
    const buckets = new Map<number, number[]>();
    checkIns.forEach((checkIn) => {
      const bucket = Math.floor(new Date(checkIn.recorded_at).getHours() / 3) * 3;
      const values = buckets.get(bucket) || [];
      values.push((checkInEnergy5(checkIn) ?? 0) * 2);
      buckets.set(bucket, values);
    });
    return [...buckets.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([hour, values]) => ({
        hour,
        avg: values.reduce((sum, value) => sum + value, 0) / values.length,
      }));
  }, [checkIns]);

  const openByDemand = DEMAND_BANDS.map((band) => ({
    ...band,
    count: openTasks.filter((task) => task.cognitive_demand === band.key).length,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Insights"
        subtitle="How your week actually went — what you finished, when your energy showed up, and what it cost you."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        <InsightStatCard
          icon={CircleCheck}
          label="Done this week"
          value={doneThisWeek.length}
          hint={`${deepDoneThisWeek.length} deep-focus tasks`}
        />
        <InsightStatCard
          icon={ListChecks}
          label="Still open"
          value={openTasks.length}
          hint="Across all courses"
        />
        <InsightStatCard
          icon={Zap}
          label="Avg energy"
          value={avgEnergy ?? "—"}
          hint={recentCheckIns.length ? `From ${recentCheckIns.length} check-ins` : "No check-ins this week"}
        />
        <InsightStatCard
          icon={Flame}
          label="Sessions logged"
          value={feedback.length}
          hint="Feedback you've recorded"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <EnergyByTimeCard buckets={energyByBucket} />
        <OpenDemandCard rows={openByDemand} loading={loading} />
      </div>

      <LearnedPatternsSection accuracy={accuracy} completion={completion} />
      <RecentSessionsSection feedback={feedback} />
    </div>
  );
}
