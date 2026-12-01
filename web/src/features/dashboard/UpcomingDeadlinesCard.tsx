/**
 * [INPUT]: depends on Link from @tanstack/react-router, deadlineLabel from @/lib/format, AcademicTask from @/data/types
 * [OUTPUT]: provides UpcomingDeadlinesCard and UpcomingDeadlinesCardProps
 * [POS]: upcoming deadlines list card of web/src/features/dashboard, ported 1:1 from _authed-CUAgltxX.js
 *        (functions X and xe); rendered in the right column of DashboardPage.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { Link } from "@tanstack/react-router";
import type { AcademicTask } from "@/data/types";
import { deadlineLabel } from "@/lib/format";

export interface UpcomingDeadlinesCardProps {
  tasks?: AcademicTask[];
  now?: Date;
  limit?: number;
}

function DeadlineRing({ deadline, now }: { deadline: string; now: Date }) {
  const hoursLeft = (new Date(deadline).getTime() - now.getTime()) / 36e5;
  const progress = Math.max(0.08, Math.min(1, 1 - hoursLeft / 96));
  const stroke =
    hoursLeft <= 24 ? "hsl(var(--destructive))" : hoursLeft <= 72 ? "hsl(var(--chart-1))" : "hsl(var(--teal))";
  const circumference = 2 * Math.PI * 12;

  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0 -rotate-90" aria-hidden="true">
      <circle cx="16" cy="16" r={12} fill="none" stroke="hsl(var(--border))" strokeWidth="3" />
      <circle
        cx="16"
        cy="16"
        r={12}
        fill="none"
        stroke={stroke}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={`${progress * circumference} ${circumference}`}
      />
    </svg>
  );
}

export function UpcomingDeadlinesCard({ tasks = [], now = new Date(), limit = 5 }: UpcomingDeadlinesCardProps) {
  const upcoming = [...tasks]
    .filter((task): task is AcademicTask & { deadline: string } => task.status !== "done" && Boolean(task.deadline))
    .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
    .slice(0, limit);

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-base font-semibold text-primary">Upcoming deadlines</h2>
        <Link to="/tasks" className="text-xs font-medium text-muted-foreground hover:text-primary">
          All tasks
        </Link>
      </div>
      <ul className="mt-3 space-y-1">
        {upcoming.map((task) => (
          <li key={task.id} className="flex items-center gap-3 rounded-xl px-1 py-2">
            <DeadlineRing deadline={task.deadline} now={now} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-primary">{task.title}</p>
              <p className="truncate text-xs text-muted-foreground">
                {task.course} · {deadlineLabel(task.deadline, now)}
              </p>
            </div>
          </li>
        ))}
        {upcoming.length === 0 && (
          <li className="rounded-xl bg-surface/70 px-3 py-3 text-sm text-muted-foreground">
            Nothing due. Enjoy the breathing room.
          </li>
        )}
      </ul>
    </section>
  );
}
