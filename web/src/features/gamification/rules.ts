/**
 * [INPUT]: none
 * [OUTPUT]: provides XP_RULES, xpLabelFor and the XpAction union — how much XP each action earns and its display label
 * [POS]: tuning table of web/src/features/gamification; xp.ts reads XP amounts on award and derive.ts reads labels for recent items
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
export type XpAction =
  | "checkin"
  | "task_complete"
  | "subtask_complete"
  | "session_complete"
  | "feedback"
  | "feedback_logged"
  | "plan_accepted"
  | "replan"
  | "health_sync";

interface XpRule {
  label: string;
  xp: (minutes: number | null) => number;
}

/** Longer focused work earns more, capped so one marathon cannot outweigh steady days. */
const byMinutes = (base: number, perTen: number, cap: number) => (minutes: number | null) =>
  Math.min(cap, base + Math.floor(Math.max(0, minutes ?? 0) / 10) * perTen);

export const XP_RULES: Record<XpAction, XpRule> = {
  checkin: { label: "Energy check-in", xp: () => 10 },
  task_complete: { label: "Task completed", xp: byMinutes(20, 2, 60) },
  subtask_complete: { label: "Step completed", xp: () => 8 },
  session_complete: { label: "Study session completed", xp: byMinutes(10, 1, 25) },
  feedback: { label: "Session feedback logged", xp: () => 6 },
  feedback_logged: { label: "Session feedback logged", xp: () => 6 },
  plan_accepted: { label: "Plan accepted", xp: () => 5 },
  replan: { label: "Re-planned after a crash", xp: () => 10 },
  health_sync: { label: "Body data synced", xp: () => 5 },
};

export function xpLabelFor(action: string, note?: string | null): string {
  const trimmed = note?.trim();
  if (trimmed) return trimmed;
  return XP_RULES[action as XpAction]?.label ?? action;
}
