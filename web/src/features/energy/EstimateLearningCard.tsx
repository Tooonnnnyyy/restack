/**
 * [INPUT]: depends on GraduationCap from lucide-react, EnergyCheckIn/UserProfile types, adjustPredictions/buildPredictions/checkInEnergy5/nearestPrediction from @/features/pulse/model
 * [OUTPUT]: provides EstimateLearningCard and EstimateLearningCardProps
 * [POS]: prediction calibration breakdown card of web/src/features/energy, ported from energy-DY2Ste_U.js; compares predicted vs checked-in energy on EnergyPage
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { GraduationCap } from "lucide-react";
import type { EnergyCheckIn, UserProfile } from "@/data/types";
import { adjustPredictions, buildPredictions, checkInEnergy5, nearestPrediction } from "@/features/pulse/model";

export interface EstimateLearningCardProps {
  profile: UserProfile | null;
  checkIns?: EnergyCheckIn[];
}

export function EstimateLearningCard({ profile, checkIns = [] }: EstimateLearningCardProps) {
  const basePredictions = buildPredictions(profile);
  const { samples, adjusted, confidence, meanGap } = adjustPredictions(basePredictions, checkIns);
  const recent = [...checkIns]
    .filter((checkIn) => checkInEnergy5(checkIn) && checkIn.recorded_at)
    .sort((a, b) => new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime())
    .slice(0, 4)
    .map((checkIn) => {
      const hour = new Date(checkIn.recorded_at).getHours();
      const predicted = nearestPrediction(basePredictions, hour);
      return {
        id: checkIn.id,
        hour,
        predicted: predicted == null ? null : Math.round(predicted * 10),
        actual: (checkInEnergy5(checkIn) ?? 0) * 20,
        at: checkIn.recorded_at,
      };
    });

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center gap-2">
        <GraduationCap className="h-4 w-4 text-lavender" />
        <h2 className="font-display text-base font-semibold text-primary">How your estimate is learning</h2>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {adjusted
          ? `Adjusted from ${samples} check-ins · confidence ${Math.round(confidence * 100)}%. Your onboarding estimate stays the starting point; each check-in nudges the curve.`
          : samples === 0
            ? "Still using your onboarding estimate. Log a check-in and PULSE starts comparing it with the prediction."
            : `Using your onboarding estimate. ${samples} of 2 check-ins logged — predictions start shifting once there are two.`}
      </p>
      {adjusted && Math.abs(meanGap) >= 1 && (
        <p className="mt-2 rounded-xl bg-surface/70 px-3 py-2 text-xs text-muted-foreground">
          On average your checked-in energy runs{" "}
          <span className="font-semibold text-primary">{Math.abs(meanGap)} points</span>{" "}
          {meanGap > 0 ? "above" : "below"} the estimate.
        </p>
      )}
      {recent.length > 0 && (
        <ul className="mt-3 divide-y divide-border/70">
          <li className="flex items-center justify-between pb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            <span>When</span>
            <span className="flex gap-6">
              <span>Predicted</span>
              <span>Actual</span>
            </span>
          </li>
          {recent.map((row) => (
            <li key={row.id} className="flex items-center justify-between py-2 text-sm">
              <span className="text-muted-foreground">
                {new Date(row.at).toLocaleDateString("en-US", { weekday: "short" })}{" "}
                {`${Math.floor(row.hour) % 12 || 12}${row.hour < 12 ? "am" : "pm"}`}
              </span>
              <span className="flex gap-6 tabular-nums">
                <span className="w-10 text-right font-medium text-accent-foreground">
                  {row.predicted == null ? "—" : `${row.predicted}%`}
                </span>
                <span className="w-10 text-right font-semibold text-teal">{row.actual}%</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
