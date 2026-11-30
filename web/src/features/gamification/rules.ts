/**
 * [INPUT]: none
 * [OUTPUT]: provides XP_RULES and the XpAction union — how much XP each action earns
 * [POS]: tuning table of web/src/features/gamification. xp.ts reads it on every award; derive.ts never does (it sums facts).
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
export type XpAction =
  | "checkin"
  | "task_complete"
  | "subtask_complete"
  | "session_complete"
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
  task_complete: { label: "Task complete", xp: byMinutes(20, 2, 60) },
  subtask_complete: { label: "Step complete", xp: () => 8 },
  session_complete: { label: "Boost session", xp: byMinutes(10, 1, 25) },
  feedback_logged: { label: "Session logged", xp: () => 6 },
  plan_accepted: { label: "Plan accepted", xp: () => 5 },
  replan: { label: "Re-planned after a crash", xp: () => 10 },
  health_sync: { label: "Body data synced", xp: () => 5 },
};
