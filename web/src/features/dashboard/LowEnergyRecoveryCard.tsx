/**
 * [INPUT]: depends on lucide-react icons and AcademicTask from @/data/types
 * [OUTPUT]: provides LowEnergyRecoveryCard and LowEnergyRecoveryCardProps
 * [POS]: optional low-energy recovery card of web/src/features/dashboard, ported 1:1 from _authed-CUAgltxX.js
 *        (constant K and function ve); shown on DashboardPage when check-in energy is 2 or below.
 *        PULSE system addition: "Re-plan the rest of my day" (the ReStack crash re-plan, features/pulse/replan.ts).
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { CirclePause, Footprints, Moon, Sprout, Timer, X, type LucideIcon } from "lucide-react";
import type { AcademicTask } from "@/data/types";

interface RecoveryOption {
  Icon: LucideIcon;
  title: string;
  detail: string;
}

const RECOVERY_OPTIONS: RecoveryOption[] = [
  { Icon: Footprints, title: "A short walk", detail: "Ten minutes outside resets attention better than scrolling does." },
  { Icon: CirclePause, title: "A screen-free break", detail: "Five minutes away from every display, then come back." },
  { Icon: Moon, title: "A brief nap", detail: "Twenty minutes at most, and only if your schedule allows it." },
  { Icon: Timer, title: "A five-minute start", detail: "Open the file, do the first small step, then decide." },
  { Icon: Sprout, title: "A smaller academic task", detail: "Something light still counts as progress today." },
];

export interface LowEnergyRecoveryCardProps {
  energy: number;
  smallestTask?: AcademicTask;
  onStartSmall: (task: AcademicTask) => void;
  onDismiss: () => void;
  onReplan?: () => void;
  replanning?: boolean;
}

export function LowEnergyRecoveryCard({
  energy,
  smallestTask,
  onStartSmall,
  onDismiss,
  onReplan,
  replanning = false,
}: LowEnergyRecoveryCardProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-primary">Running low? These are optional.</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            You rated your energy {energy}/5. Recovery is a legitimate way to protect the rest of the day — PULSE won't
            force a break on you.
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss recovery suggestions"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-surface hover:text-primary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {RECOVERY_OPTIONS.map(({ Icon, title, detail }) => (
          <li key={title} className="flex items-start gap-2.5 rounded-xl bg-surface/60 px-3 py-2.5">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-primary">{title}</p>
              <p className="text-xs text-muted-foreground">{detail}</p>
            </div>
          </li>
        ))}
      </ul>
      {smallestTask && (
        <button
          type="button"
          onClick={() => onStartSmall(smallestTask)}
          className="mt-3 text-xs font-semibold text-accent-foreground underline-offset-4 hover:underline"
        >
          Start the lightest task instead — {smallestTask.title}
        </button>
      )}
      {onReplan && (
        <button
          type="button"
          disabled={replanning}
          onClick={onReplan}
          className="mt-3 block rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
        >
          {replanning ? "Re-planning…" : "I'm crashing — re-plan the rest of my day"}
        </button>
      )}
    </section>
  );
}
