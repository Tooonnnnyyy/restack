/**
 * [INPUT]: none
 * [OUTPUT]: provides needsCrisisSupport(text) — a conservative, rule-based check for self-harm or suicide language
 * [POS]: guardrail of web/src/features/ai. Runs before any model, on every message and search, entirely on the device.
 *        A match always surfaces CRISIS_LINES; it never blocks the student from continuing.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
const PATTERNS: RegExp[] = [
  /\b(kill|hurt|harm|cut)\s+(myself|me)\b/i,
  /\bsuicid/i,
  /\b(end|take)\s+(my|my own)\s+life\b/i,
  /\b(want|wanna|going)\s+to\s+die\b/i,
  /\bdon'?t\s+want\s+to\s+(live|be\s+alive|exist)\b/i,
  /\bno\s+(reason|point)\s+(to|in)\s+(live|living)\b/i,
  /\bbetter\s+off\s+(dead|without\s+me)\b/i,
  /\bself[-\s]?harm/i,
  /\b(me\s+tuer|me\s+suicider|envie\s+de\s+mourir)\b/i,
  /(自杀|輕生|轻生|不想活|想死|伤害自己|傷害自己|结束生命)/,
];

export const needsCrisisSupport = (text: string) => PATTERNS.some((p) => p.test(text));
