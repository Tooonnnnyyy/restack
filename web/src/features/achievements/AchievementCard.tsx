/**
 * [INPUT]: depends on Check and Lock from lucide-react, cn from @/lib/utils, Achievement from @/features/gamification/derive
 * [OUTPUT]: provides AchievementCard
 * [POS]: badge progress card of web/src/features/achievements, ported 1:1 from achievements-C38N6Y5M.js
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { Check, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Achievement } from "@/features/gamification/derive";

export interface AchievementCardProps {
  achievement: Achievement;
}

export function AchievementCard({ achievement }: AchievementCardProps) {
  const { label, description, unlocked, value, target, percent } = achievement;

  return (
    <div
      className={cn(
        "rounded-2xl border p-4 transition-colors",
        unlocked ? "border-teal/30 bg-teal-tint/40" : "border-border bg-card",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
            unlocked ? "bg-teal text-white" : "bg-surface text-muted-foreground",
          )}
        >
          {unlocked ? <Check className="h-5 w-5" /> : <Lock className="h-4 w-4" />}
        </span>
        <div className="min-w-0">
          <p className="font-display text-sm font-semibold text-primary">{label}</p>
          <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{description}</p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface">
          <div
            className={cn("h-1.5 rounded-full transition-all duration-700", unlocked ? "bg-teal" : "bg-lavender")}
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground">
          {value}/{target}
        </span>
      </div>

      {unlocked && <p className="mt-2 text-[11px] font-semibold text-teal">Unlocked</p>}
    </div>
  );
}
