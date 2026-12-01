/**
 * [INPUT]: depends on Button from @/components/ui/button, Input from @/components/ui/input, cn from @/lib/utils,
 *          ENERGY_LABELS from @/features/pulse/model
 * [OUTPUT]: provides CheckInCard and CheckInCardProps
 * [POS]: controlled energy/focus check-in card of web/src/features/checkin, ported from CheckInCard-Bf0OiZ6g.js (export t);
 *        paired with EnergyCurveChart and logCheckIn.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ENERGY_LABELS } from "@/features/pulse/model";
import { cn } from "@/lib/utils";

/* ----------------------------------------------------------- rating row --- */
interface RatingScaleProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
}

const LEVELS = [1, 2, 3, 4, 5] as const;

function RatingScale({ label, value, onChange }: RatingScaleProps) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-medium text-primary">{label}</span>
        <span className="text-xs font-medium text-muted-foreground">
          {value}/5 · {ENERGY_LABELS[value]}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            onClick={() => onChange(level)}
            aria-label={`${label} ${level} of 5`}
            aria-pressed={value === level}
            className={cn(
              "h-9 rounded-lg text-sm font-semibold transition-colors",
              value === level
                ? "bg-primary text-primary-foreground shadow-soft"
                : "bg-surface text-muted-foreground hover:bg-secondary",
            )}
          >
            {level}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- card --- */
export interface CheckInCardProps {
  energy: number;
  focus: number;
  reason: string;
  onEnergy: (value: number) => void;
  onFocus: (value: number) => void;
  onReason: (value: string) => void;
  onLog: () => void;
  logged?: boolean;
  saving?: boolean;
}

export function CheckInCard({
  energy,
  focus,
  reason,
  onEnergy,
  onFocus,
  onReason,
  onLog,
  logged,
  saving,
}: CheckInCardProps) {
  return (
    <div id="check-in-card" className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Energy check-in</p>
        {logged && <span className="text-[11px] font-medium text-teal">Checked in today</span>}
      </div>
      <div className="mt-3 space-y-3">
        <RatingScale label="Energy" value={energy} onChange={onEnergy} />
        <RatingScale label="Focus" value={focus} onChange={onFocus} />
        <Input
          value={reason}
          onChange={(e) => onReason(e.target.value)}
          placeholder="Optional: what's shaping it?"
          aria-label="Reason for this rating"
          className="rounded-xl"
        />
      </div>
      <Button
        onClick={onLog}
        disabled={saving}
        className="mt-4 w-full rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
      >
        {logged ? "Log another check-in" : "Log check-in"}
      </Button>
    </div>
  );
}
