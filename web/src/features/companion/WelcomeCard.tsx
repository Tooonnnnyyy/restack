/**
 * [INPUT]: none
 * [OUTPUT]: provides WelcomeCard({ onPick }) and STARTER_PROMPTS
 * [POS]: empty-conversation starter card of web/src/features/companion, ported 1:1 from Y() in companion-DLinXCfV.js.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
export const STARTER_PROMPTS = [
  "I'm tired but have 45 minutes before my next class",
  "What should I work on right now?",
  "I have an organic chemistry assignment due Friday, about two hours of work",
  "Break my essay into smaller steps",
];

export interface WelcomeCardProps {
  onPick: (prompt: string) => void;
}

export function WelcomeCard({ onPick }: WelcomeCardProps) {
  return (
    <div className="rounded-2xl border border-border bg-surface/40 p-5">
      <p className="font-display text-base font-semibold text-primary">Tell me where you're at.</p>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        I can see your open tasks, your calendar and your latest check-in. Describe a task and I'll turn it into one,
        describe how you feel and I'll log it, or ask what to do next.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onPick(prompt)}
            className="rounded-full border border-border bg-card px-3 py-1.5 text-left text-[11px] font-medium text-muted-foreground transition-colors hover:border-lavender/50 hover:text-primary"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}
