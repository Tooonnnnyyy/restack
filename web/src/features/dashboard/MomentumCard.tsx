/**
 * [INPUT]: depends on Link from @tanstack/react-router, lucide-react icons, Button from @/components/ui/button,
 *          cn from @/lib/utils, nextAchievement/Gamification from @/features/gamification/derive
 * [OUTPUT]: provides MomentumCard and MomentumCardProps
 * [POS]: gamification summary card (streak, XP, level, week dots, next achievement, rest day) of
 *        web/src/features/dashboard, ported 1:1 from _authed-CUAgltxX.js (helper Z and function Se).
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { Link } from "@tanstack/react-router";
import { Award, ChevronRight, Flame, Moon, Target, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { nextAchievement, type Gamification } from "@/features/gamification/derive";
import { cn } from "@/lib/utils";

const weekDotClass = (hasWork: boolean, isRestDay: boolean) =>
  cn(
    "h-6 w-6 rounded-full border text-[10px] font-semibold",
    hasWork && "border-teal bg-teal text-white",
    !hasWork && isRestDay && "border-lavender/50 bg-lavender-tint text-accent-foreground",
    !hasWork && !isRestDay && "border-border bg-surface text-muted-foreground",
  );

export interface MomentumCardProps {
  data: Gamification | null;
  onRestDay: () => void;
  busy?: boolean;
  canRestDay?: boolean;
}

export function MomentumCard({ data, onRestDay, busy, canRestDay = true }: MomentumCardProps) {
  if (!data) {
    return (
      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <div className="h-4 w-28 animate-pulse rounded bg-surface" />
        <div className="mt-4 h-9 w-40 animate-pulse rounded bg-surface" />
        <div className="mt-4 h-2 w-full animate-pulse rounded bg-surface" />
      </section>
    );
  }

  const { level, streak, week, recent } = data;
  const upcoming = nextAchievement(data.achievements);
  const countedToday = data.todayCompleted > 0;

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-semibold text-primary">Your momentum</h2>
        <Link
          to="/achievements"
          className="inline-flex items-center gap-0.5 text-xs font-semibold text-lavender hover:text-primary"
        >
          Achievements <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-teal-tint">
          <Flame className="h-5 w-5 text-teal" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-bold leading-tight text-primary">{streak.current}-day streak</p>
          <p className="text-[11px] text-muted-foreground">
            Longest {streak.longest} · {countedToday ? "today counts" : "nothing counted yet today"}
          </p>
        </div>
        <div className="text-right">
          <p className="inline-flex items-center gap-1 font-display text-sm font-bold text-primary">
            <Zap className="h-3.5 w-3.5 text-lavender" /> {data.xpTotal}
          </p>
          <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">total XP</p>
        </div>
      </div>
      <div className="mt-4">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-semibold text-primary">
            Level {level.current.level} · {level.current.name}
          </span>
          <span className="text-muted-foreground">
            {level.next ? `${level.remaining} XP to L${level.next.level}` : "Top level"}
          </span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface">
          <div
            className="h-2 rounded-full bg-gradient-to-r from-teal to-lavender transition-all duration-700"
            style={{ width: `${level.percent}%` }}
          />
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="flex gap-1">
          {week.days.map((day) => (
            <span
              key={day.day}
              title={`${day.day}${day.rest_day ? " · planned rest" : ""}`}
              className={weekDotClass(day.tasks_completed > 0, day.rest_day)}
            >
              <span className="grid h-full w-full place-items-center">
                {day.tasks_completed > 0 ? day.tasks_completed : ""}
              </span>
            </span>
          ))}
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
          <Target className="h-3.5 w-3.5" /> {week.completed}/{week.target} this week
        </span>
      </div>
      {upcoming && (
        <div className="mt-4 rounded-xl bg-surface/70 px-3 py-2.5">
          <div className="flex items-center gap-2">
            <Award className="h-3.5 w-3.5 text-lavender" />
            <p className="min-w-0 flex-1 truncate text-xs font-semibold text-primary">Next: {upcoming.label}</p>
            <span className="text-[11px] text-muted-foreground">
              {upcoming.value}/{upcoming.target}
            </span>
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-card">
            <div className="h-1 rounded-full bg-lavender transition-all" style={{ width: `${upcoming.percent}%` }} />
          </div>
        </div>
      )}
      {recent.length > 0 && (
        <ul className="mt-3 space-y-1">
          {recent.slice(0, 2).map((item, index) => (
            <li key={`${item.created_date}-${index}`} className="flex items-center justify-between text-[11px]">
              <span className="truncate text-muted-foreground">{item.label}</span>
              <span className="ml-2 shrink-0 font-semibold text-teal">+{item.xp}</span>
            </li>
          ))}
        </ul>
      )}
      {canRestDay && !countedToday && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onRestDay}
          disabled={busy}
          className="mt-3 h-8 w-full justify-start rounded-lg px-2 text-[11px] font-medium text-muted-foreground hover:text-primary"
        >
          <Moon className="mr-1.5 h-3.5 w-3.5" /> Take a planned rest day (keeps your streak)
        </Button>
      )}
    </section>
  );
}
