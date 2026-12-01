/**
 * [INPUT]: depends on Clock3 from lucide-react, formatTime/formatMinutes from @/lib/format,
 *          FreeWindow from @/features/pulse/recommendation
 * [OUTPUT]: provides OpenWindowsCard and OpenWindowsCardProps
 * [POS]: free-gap summary card of web/src/features/schedule, ported 1:1 from timeline-rajODuvF.js (export d);
 *        rendered on Dashboard and Schedule pages. Sibling timeline.ts holds pure timeline helpers.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { Clock3 } from "lucide-react";
import type { FreeWindow } from "@/features/pulse/recommendation";
import { formatMinutes, formatTime } from "@/lib/format";

export interface OpenWindowsCardProps {
  windows?: FreeWindow[];
  title?: string;
  subtitle?: string;
}

export function OpenWindowsCard({
  windows = [],
  title = "Open time today",
  subtitle = "Gaps between your commitments.",
}: OpenWindowsCardProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="font-display text-base font-semibold text-primary">{title}</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
      <ul className="mt-4 space-y-2">
        {windows.map((windowItem, index) => (
          <li key={`${new Date(windowItem.start).getTime()}-${index}`} className="rounded-xl bg-surface/70 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-primary">
                {formatTime(windowItem.start)} – {formatTime(windowItem.end)}
              </span>
              <span className="shrink-0 rounded-full bg-teal-tint px-2.5 py-1 text-xs font-semibold text-teal">
                {formatMinutes(windowItem.minutes)}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {windowItem.until ? `before ${windowItem.until}` : "until the end of your day"}
            </p>
          </li>
        ))}
        {windows.length === 0 && (
          <li className="flex items-center gap-2 rounded-xl bg-surface/70 px-3 py-3 text-sm text-muted-foreground">
            <Clock3 className="h-4 w-4" /> No open windows left today.
          </li>
        )}
      </ul>
    </section>
  );
}
