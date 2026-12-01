/**
 * [INPUT]: depends on BellRing from lucide-react, Button from @/components/ui/button, DayWindowDef from @/features/pulse/model
 * [OUTPUT]: provides CheckInReminderBanner and CheckInReminderBannerProps
 * [POS]: due check-in reminder callout of web/src/features/dashboard, ported 1:1 from _authed-CUAgltxX.js (function ye);
 *        rendered above the dashboard grid when a check-in window is due.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DayWindowDef } from "@/features/pulse/model";

export interface CheckInReminderBannerProps {
  window: DayWindowDef | null;
  onCheckIn: () => void;
}

export function CheckInReminderBanner({ window: reminderWindow, onCheckIn }: CheckInReminderBannerProps) {
  if (!reminderWindow) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-lavender/40 bg-lavender-tint/60 px-4 py-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card text-accent-foreground shadow-soft">
        <BellRing className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-primary">{reminderWindow.label} check-in is due</p>
        <p className="text-xs text-muted-foreground">
          One rating now keeps today's estimate honest. No check-in logged in this window yet.
        </p>
      </div>
      <Button size="sm" onClick={onCheckIn} className="rounded-xl bg-primary text-primary-foreground">
        Check in now
      </Button>
    </div>
  );
}
