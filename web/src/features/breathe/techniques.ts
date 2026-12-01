/**
 * [INPUT]: depends on the BreathingTechnique type
 * [OUTPUT]: provides TECHNIQUES (phase timings per technique) and cycleSeconds()
 * [POS]: timing table of web/src/features/breathe; BreathingPlayer animates exactly these phases
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { BreathingTechnique } from "@/data/types";

export type PhaseKind = "in" | "hold" | "out";

export interface BreathingPhase {
  kind: PhaseKind;
  label: string;
  seconds: number;
  /** circle scale at the end of the phase */
  scale: number;
}

export interface Technique {
  key: BreathingTechnique;
  name: string;
  purpose: string;
  cycles: number;
  phases: BreathingPhase[];
}

export const TECHNIQUES: Technique[] = [
  {
    key: "box",
    name: "Box breathing",
    purpose: "Steady nerves before a test",
    cycles: 6,
    phases: [
      { kind: "in", label: "Breathe in", seconds: 4, scale: 1 },
      { kind: "hold", label: "Hold", seconds: 4, scale: 1 },
      { kind: "out", label: "Breathe out", seconds: 4, scale: 0.55 },
      { kind: "hold", label: "Hold", seconds: 4, scale: 0.55 },
    ],
  },
  {
    key: "physiological_sigh",
    name: "Cyclic sighing",
    purpose: "Fastest way to take the edge off",
    cycles: 10,
    phases: [
      { kind: "in", label: "Breathe in", seconds: 3, scale: 0.9 },
      { kind: "in", label: "Top up", seconds: 1, scale: 1 },
      { kind: "out", label: "Long breath out", seconds: 6, scale: 0.55 },
    ],
  },
  {
    key: "four_seven_eight",
    name: "4-7-8",
    purpose: "Wind down for sleep",
    cycles: 4,
    phases: [
      { kind: "in", label: "Breathe in", seconds: 4, scale: 1 },
      { kind: "hold", label: "Hold", seconds: 7, scale: 1 },
      { kind: "out", label: "Breathe out", seconds: 8, scale: 0.55 },
    ],
  },
  {
    key: "coherent",
    name: "Coherent breathing",
    purpose: "Reset between study blocks",
    cycles: 30,
    phases: [
      { kind: "in", label: "Breathe in", seconds: 5, scale: 1 },
      { kind: "out", label: "Breathe out", seconds: 5, scale: 0.55 },
    ],
  },
];

export const cycleSeconds = (t: Technique) => t.phases.reduce((s, p) => s + p.seconds, 0);
export const techniqueByKey = (key: BreathingTechnique) => TECHNIQUES.find((t) => t.key === key) ?? TECHNIQUES[0];
