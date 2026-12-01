/**
 * [INPUT]: depends on LucideIcon from lucide-react, ENERGY_LABELS/ENERGY_LABELS_LONG from @/features/pulse/model, cn from @/lib/utils
 * [OUTPUT]: provides DayPartRatingRow and DayPartRatingRowProps
 * [POS]: 1-5 energy selector row of web/src/features/energy, ported from energy-profile-gyXwIrdF.js; rendered on EnergyProfilePage
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { LucideIcon } from "lucide-react";
import { ENERGY_LABELS, ENERGY_LABELS_LONG } from "@/features/pulse/model";
import { cn } from "@/lib/utils";

const LEVELS = [1, 2, 3, 4, 5] as const;

export interface DayPartRatingRowProps {
  label: string;
  hint: string;
  Icon: LucideIcon;
  value: number;
  onChange: (value: number) => void;
}

export function DayPartRatingRow({ label, hint, Icon, value, onChange }: DayPartRatingRowProps) {
  return (
    <div className="rounded-xl border border-border/70 bg-surface/40 p-3">
      <div className="flex items-start gap-2">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-primary">{label}</p>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
        <span className="text-xs font-semibold text-muted-foreground">
          {value}/5 · {ENERGY_LABELS[value]}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            onClick={() => onChange(level)}
            aria-label={`${label} energy ${level} of 5`}
            aria-pressed={value === level}
            title={ENERGY_LABELS_LONG[level]}
            className={cn(
              "h-9 rounded-lg text-sm font-semibold transition-colors",
              value === level
                ? "bg-primary text-primary-foreground shadow-soft"
                : "bg-card text-muted-foreground hover:bg-secondary",
            )}
          >
            {level}
          </button>
        ))}
      </div>
    </div>
  );
}
