/**
 * [INPUT]: depends on BatteryCharging, CalendarClock, Sparkles from lucide-react; EnergyCheckIn from @/data/types;
 *          FreeWindow, RankedTask from @/features/pulse/recommendation; formatMinutes, formatTime from @/lib/format
 * [OUTPUT]: provides ContextSidebar({ checkIn, currentEnergy, currentFocus, nextWindow, topMatch })
 * [POS]: right-hand context and suggestions sidebar of web/src/features/companion, ported 1:1 from companion-DLinXCfV.js.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { BatteryCharging, CalendarClock, Sparkles } from "lucide-react";
import type { EnergyCheckIn } from "@/data/types";
import type { FreeWindow, RankedTask } from "@/features/pulse/recommendation";
import { formatMinutes, formatTime } from "@/lib/format";

export interface ContextSidebarProps {
  checkIn: EnergyCheckIn | null;
  currentEnergy: number;
  currentFocus: number;
  nextWindow: FreeWindow | null;
  topMatch: RankedTask | null;
}

export function ContextSidebar({
  checkIn,
  currentEnergy,
  currentFocus,
  nextWindow,
  topMatch,
}: ContextSidebarProps) {
  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-lavender" />
          <h2 className="font-display text-base font-semibold text-primary">What I can see</h2>
        </div>
        <ul className="mt-3 space-y-3 text-sm">
          <li className="flex items-start gap-2.5">
            <BatteryCharging className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
            <div>
              <p className="font-medium text-primary">
                {checkIn ? `Energy ${currentEnergy}/5 · focus ${currentFocus}/5` : "No check-in yet today"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {checkIn ? `Logged at ${formatTime(checkIn.recorded_at)}` : "Say how you feel and I'll log one for you."}
              </p>
            </div>
          </li>
          <li className="flex items-start gap-2.5">
            <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-lavender" />
            <div>
              <p className="font-medium text-primary">
                {nextWindow ? `${formatMinutes(nextWindow.minutes)} free from ${formatTime(nextWindow.start)}` : "No free window left today"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {nextWindow?.until ? `Next commitment: ${nextWindow.until}` : "Based on today's calendar."}
              </p>
            </div>
          </li>
          <li className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
            <div>
              <p className="font-medium text-primary">{topMatch ? topMatch.task.title : "No open tasks"}</p>
              <p className="text-[11px] text-muted-foreground">
                {topMatch
                  ? `Top match right now (${topMatch.score}). ${topMatch.split ? "Split session suggested." : ""}`
                  : "Add a task and it becomes part of every suggestion."}
              </p>
            </div>
          </li>
        </ul>
        <p className="mt-3 border-t border-border pt-3 text-[11px] leading-snug text-muted-foreground">
          These are your stored records. The assistant never invents a task, deadline or event.
        </p>
      </section>
      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <h2 className="font-display text-base font-semibold text-primary">Good things to ask</h2>
        <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
          <li>“I'm exhausted and have 45 minutes free.”</li>
          <li>“I need to study for my anatomy quiz next week.”</li>
          <li>“I'm too tired for chemistry — what else can I do?”</li>
          <li>“Help me plan the next three days.”</li>
        </ul>
      </section>
    </div>
  );
}
