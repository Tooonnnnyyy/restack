/**
 * [INPUT]: depends on Button from @/components/ui/button, cn from @/lib/utils, formatMinutes from @/lib/format,
 *          planBlocks/FreeWindow/PlannedBlock/RankedTask from @/features/pulse/recommendation, lucide-react icons
 * [OUTPUT]: provides SchedulingModeCard, SchedulingModeCardProps, SchedulingMode
 * [POS]: suggestion vs auto-scheduling control card of web/src/features/dashboard, ported 1:1 from
 *        _authed-CUAgltxX.js (constants q, J and function Y); rendered in the right column of DashboardPage.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useMemo, useState } from "react";
import { CalendarCheck, CalendarPlus, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { planBlocks, type FreeWindow, type PlannedBlock, type RankedTask } from "@/features/pulse/recommendation";
import { formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";

export type SchedulingMode = "suggest" | "auto";

interface ModeOption {
  key: SchedulingMode;
  label: string;
  detail: string;
}

const SCHEDULING_MODES: ModeOption[] = [
  { key: "suggest", label: "Suggestion mode", detail: "PULSE recommends tasks and leaves your calendar alone." },
  { key: "auto", label: "Auto-scheduling", detail: "PULSE proposes study blocks for your free time." },
];

const formatBlockRange = (start: Date, end: Date) =>
  `${new Date(start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} – ${new Date(end).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;

export interface SchedulingModeCardProps {
  mode?: string;
  onChangeMode: (mode: SchedulingMode) => void;
  ranked?: RankedTask[];
  windows?: FreeWindow[];
  onApprove: (blocks: PlannedBlock[]) => void;
  saving?: boolean;
}

export function SchedulingModeCard({
  mode = "suggest",
  onChangeMode,
  ranked = [],
  windows = [],
  onApprove,
  saving,
}: SchedulingModeCardProps) {
  const [dismissed, setDismissed] = useState(false);
  const blocks = useMemo(() => (mode === "auto" ? planBlocks(ranked, windows) : []), [mode, ranked, windows]);

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="font-display text-base font-semibold text-primary">Scheduling</h2>
      <div className="mt-3 space-y-1.5">
        {SCHEDULING_MODES.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => {
              setDismissed(false);
              onChangeMode(option.key);
            }}
            aria-pressed={mode === option.key}
            className={cn(
              "w-full rounded-xl border px-3 py-2.5 text-left transition-colors",
              mode === option.key ? "border-lavender bg-lavender-tint/70" : "border-border bg-card hover:bg-surface/60",
            )}
          >
            <p className="text-sm font-semibold text-primary">{option.label}</p>
            <p className="text-xs text-muted-foreground">{option.detail}</p>
          </button>
        ))}
      </div>
      {mode === "auto" && (
        <div className="mt-3 border-t border-border pt-3">
          {blocks.length === 0 ? (
            <p className="text-xs text-muted-foreground">No free block long enough to place a study session right now.</p>
          ) : dismissed ? (
            <p className="text-xs text-muted-foreground">Proposals dismissed for now.</p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-lavender" /> Proposed blocks
                </p>
                <button
                  type="button"
                  onClick={() => setDismissed(true)}
                  aria-label="Dismiss proposals"
                  className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground hover:bg-surface"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <ul className="mt-2 space-y-1.5">
                {blocks.map((block) => (
                  <li key={`${block.task.id}-${block.start.getTime()}`} className="rounded-xl bg-surface/60 px-3 py-2">
                    <p className="text-xs font-semibold text-primary">{formatBlockRange(block.start, block.end)}</p>
                    <p className="truncate text-sm text-primary">{block.task.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatMinutes(block.minutes)}
                      {block.rest > 0 ? ` · ${formatMinutes(block.rest)} left afterwards` : ""}
                    </p>
                  </li>
                ))}
              </ul>
              <Button
                onClick={() => onApprove(blocks)}
                disabled={saving}
                size="sm"
                className="mt-2 w-full rounded-xl bg-primary text-primary-foreground"
              >
                <CalendarPlus className="mr-1.5 h-4 w-4" /> Add these blocks to my calendar
              </Button>
            </>
          )}
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <CalendarCheck className="h-3.5 w-3.5" /> Nothing is added to your calendar until you approve it.
          </p>
        </div>
      )}
    </section>
  );
}
