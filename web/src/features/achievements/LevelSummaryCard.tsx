/**
 * [INPUT]: depends on Award, Flame, Moon, Target, Zap from lucide-react, Button from @/components/ui/button,
 *          and Gamification from @/features/gamification/derive
 * [OUTPUT]: provides LevelSummaryCard
 * [POS]: hero progress section of web/src/features/achievements, ported 1:1 from achievements-C38N6Y5M.js
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { ComponentType } from "react";
import { Award, Flame, Moon, Target, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Gamification } from "@/features/gamification/derive";

interface StatTileProps {
  icon: ComponentType<{ className?: string }>;
  value: string | number;
  label: string;
}

function StatTile({ icon: Icon, value, label }: StatTileProps) {
  return (
    <div className="rounded-xl bg-surface/70 px-3 py-2 text-center">
      <Icon className="mx-auto h-3.5 w-3.5 text-lavender" />
      <p className="mt-1 font-display text-sm font-bold text-primary">{value}</p>
      <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
    </div>
  );
}

export interface LevelSummaryCardProps {
  gamification: Gamification;
  unlockedCount: number;
  onRestDay: () => void;
}

export function LevelSummaryCard({ gamification, unlockedCount, onRestDay }: LevelSummaryCardProps) {
  const { level, streak, week, stats, xpTotal, achievements } = gamification;

  return (
    <section className="rounded-[24px] border border-border bg-card p-5 shadow-soft sm:p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Level {level.current.level}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-primary">{level.current.name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {xpTotal} XP total
            {level.next ? ` · ${level.remaining} XP to ${level.next.name}` : " · top level reached"}
          </p>
        </div>

        <div className="flex gap-2">
          <StatTile icon={Flame} value={`${streak.current}d`} label="Streak" />
          <StatTile icon={Award} value={`${unlockedCount}/${achievements.length}`} label="Badges" />
          <StatTile icon={Target} value={`${week.completed}/${week.target}`} label="Week" />
          <StatTile icon={Zap} value={xpTotal} label="XP" />
        </div>
      </div>

      <div className="mt-5">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-semibold text-primary">
            {level.current.name}
            {level.next ? ` → ${level.next.name}` : ""}
          </span>
          <span className="text-muted-foreground">
            {level.into}/{level.span || level.into} XP
          </span>
        </div>
        <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-surface">
          <div
            className="h-2.5 rounded-full bg-gradient-to-r from-teal to-lavender transition-all duration-700"
            style={{ width: `${level.percent}%` }}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <p className="text-[11px] text-muted-foreground">
          Longest streak {streak.longest} days · {stats.tasksCompleted} tasks completed · {stats.checkIns} check-ins ·{" "}
          {stats.feedback} feedback records
        </p>
        <Button variant="outline" size="sm" onClick={onRestDay} className="ml-auto h-8 rounded-lg text-xs">
          <Moon className="mr-1.5 h-3.5 w-3.5" /> Planned rest day
        </Button>
      </div>
    </section>
  );
}
