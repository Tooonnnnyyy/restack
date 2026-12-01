/**
 * [INPUT]: depends on ./techniques, entities.BreathingSession, awardXp, shadcn Button
 * [OUTPUT]: provides BreathingPlayer({ initial }) — guided breathing with an animated circle, mood before/after, XP
 * [POS]: core interaction of web/src/features/breathe (DP Breath). Animation uses transform only and respects
 *        prefers-reduced-motion by switching to a counting label. A finished session is saved and earns XP.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useReducer, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { entities } from "@/data/entities";
import { awardXp } from "@/features/gamification/xp";
import type { BreathingTechnique } from "@/data/types";
import { TECHNIQUES, cycleSeconds, techniqueByKey, type Technique } from "./techniques";

const MOODS = [
  { value: 1, label: "Very tense" },
  { value: 2, label: "Tense" },
  { value: 3, label: "Okay" },
  { value: 4, label: "Calm" },
  { value: 5, label: "Very calm" },
];

type Stage = "setup" | "running" | "paused" | "after";

interface RunState {
  stage: Stage;
  cycle: number;
  phaseIndex: number;
  remaining: number;
}

type RunAction =
  | { type: "start" | "reset" | "tick"; technique: Technique }
  | { type: "stage"; stage: Stage };

const startState = (t: Technique): RunState => ({ stage: "setup", cycle: 0, phaseIndex: 0, remaining: t.phases[0].seconds });

/** Pure timer step: count down the phase, advance phases, then rounds, then finish. */
function reduce(state: RunState, action: RunAction): RunState {
  if (action.type === "reset") return startState(action.technique);
  if (action.type === "start") return { ...startState(action.technique), stage: "running" };
  if (action.type === "stage") return { ...state, stage: action.stage };
  if (state.stage !== "running") return state;
  if (state.remaining > 1) return { ...state, remaining: state.remaining - 1 };
  const phases = action.technique.phases;
  if (state.phaseIndex + 1 < phases.length) {
    return { ...state, phaseIndex: state.phaseIndex + 1, remaining: phases[state.phaseIndex + 1].seconds };
  }
  const cycle = state.cycle + 1;
  if (cycle >= action.technique.cycles) return { ...state, cycle, stage: "after" };
  return { ...state, cycle, phaseIndex: 0, remaining: phases[0].seconds };
}

export function BreathingPlayer({ initial = "box" as BreathingTechnique }: { initial?: BreathingTechnique }) {
  const [technique, setTechnique] = useState(() => techniqueByKey(initial));
  const [moodBefore, setMoodBefore] = useState<number | null>(null);
  const [run, dispatch] = useReducer(reduce, technique, startState);
  const { stage, cycle, phaseIndex, remaining } = run;
  const elapsed = useRef(0);

  useEffect(() => {
    const next = techniqueByKey(initial);
    setTechnique(next);
    dispatch({ type: "reset", technique: next });
  }, [initial]);

  useEffect(() => {
    if (stage !== "running") return;
    const timer = window.setInterval(() => {
      elapsed.current += 1;
      dispatch({ type: "tick", technique });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, technique]);

  const phase = technique.phases[phaseIndex];
  const totalSeconds = cycleSeconds(technique) * technique.cycles;

  const start = () => {
    elapsed.current = 0;
    dispatch({ type: "start", technique });
  };
  const setStage = (next: Stage) => dispatch({ type: "stage", stage: next });

  const finish = async (moodAfter: number | null) => {
    try {
      const session = await entities.BreathingSession.create({
        technique: technique.key,
        cycles: cycle,
        seconds: elapsed.current,
        mood_before: moodBefore,
        mood_after: moodAfter,
        heart_rate_before: null,
        heart_rate_after: null,
        recorded_at: new Date().toISOString(),
      });
      await awardXp("session_complete", { sourceId: session.id, minutes: Math.round(elapsed.current / 60), note: technique.name });
      toast.success(moodBefore && moodAfter && moodAfter > moodBefore ? "Nice — calmer than when you started." : "Session saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the session.");
    }
    dispatch({ type: "reset", technique });
    setMoodBefore(null);
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-wrap gap-2">
        {TECHNIQUES.map((t) => (
          <button
            key={t.key}
            type="button"
            disabled={stage === "running"}
            onClick={() => {
              setTechnique(t);
              dispatch({ type: "reset", technique: t });
            }}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-60",
              t.key === technique.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface/60 hover:bg-surface",
            )}
          >
            {t.name}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {technique.purpose} · {technique.cycles} rounds · about {Math.max(1, Math.round(totalSeconds / 60))} min
      </p>

      <div className="relative mx-auto my-6 flex h-56 w-56 items-center justify-center">
        <div
          aria-hidden
          className="absolute inset-0 rounded-full bg-teal-tint motion-reduce:hidden"
          style={{
            transform: `scale(${stage === "running" ? phase.scale : 0.55})`,
            transition: `transform ${stage === "running" ? phase.seconds : 0.4}s ease-in-out`,
          }}
        />
        <div aria-hidden className="absolute inset-[22%] rounded-full bg-teal/15" />
        <div className="relative text-center" aria-live="polite">
          <p className="font-display text-xl font-bold text-primary">{stage === "running" || stage === "paused" ? phase.label : "Ready"}</p>
          <p className="text-3xl font-bold tabular-nums text-foreground">{stage === "running" || stage === "paused" ? remaining : "·"}</p>
          {(stage === "running" || stage === "paused") && (
            <p className="text-xs text-muted-foreground">
              Round {Math.min(cycle + 1, technique.cycles)} of {technique.cycles}
            </p>
          )}
        </div>
      </div>

      {stage === "setup" && (
        <div className="space-y-3">
          <p className="text-sm font-medium">How do you feel right now?</p>
          <div className="flex flex-wrap gap-2">
            {MOODS.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setMoodBefore(m.value)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition-colors",
                  moodBefore === m.value ? "border-lavender bg-lavender-tint text-accent-foreground" : "border-border hover:bg-surface",
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
          <Button className="w-full" onClick={start}>
            <Play /> Start
          </Button>
        </div>
      )}

      {(stage === "running" || stage === "paused") && (
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => setStage(stage === "running" ? "paused" : "running")}>
            {stage === "running" ? <Pause /> : <Play />} {stage === "running" ? "Pause" : "Resume"}
          </Button>
          <Button variant="ghost" onClick={() => setStage("after")}>
            Finish
          </Button>
          <Button variant="ghost" size="icon" aria-label="Restart" onClick={start}>
            <RotateCcw />
          </Button>
        </div>
      )}

      {stage === "after" && (
        <div className="space-y-3">
          <p className="text-sm font-medium">And now?</p>
          <div className="flex flex-wrap gap-2">
            {MOODS.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => finish(m.value)}
                className="rounded-full border border-border px-3 py-1.5 text-sm transition-colors hover:bg-teal-tint"
              >
                {m.label}
              </button>
            ))}
          </div>
          <Button variant="ghost" className="w-full" onClick={() => finish(null)}>
            Skip and save
          </Button>
        </div>
      )}
    </div>
  );
}
