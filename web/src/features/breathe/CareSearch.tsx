/**
 * [INPUT]: depends on searchSelfCare/loadLocalModel/useLocalModel/LOCAL_MODEL from @/features/ai/localModel,
 *          needsCrisisSupport from @/features/ai/safety, CRISIS_LINES, ResourceCard
 * [OUTPUT]: provides CareSearch({ onBreathe }) — "Ask PULSE" natural-language search over the self-care library
 * [POS]: entry point of web/src/features/breathe. The first focus starts the on-device model download (about 23 MB,
 *        cached); results appear instantly from keyword search and sharpen once the model is ready. Crisis language
 *        always shows the support lines first.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useState } from "react";
import { Cpu, LifeBuoy, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { LOCAL_MODEL, loadLocalModel, searchSelfCare, useLocalModel, type CareMatch } from "@/features/ai/localModel";
import { needsCrisisSupport } from "@/features/ai/safety";
import { CRISIS_LINES } from "./library";
import { ResourceCard } from "./ResourceCard";
import type { BreathingTechnique } from "@/data/types";

const EXAMPLES = ["I can't fall asleep before my midterm", "can't start my essay", "my heart is racing", "feeling lonely in first year"];

export function CrisisCard() {
  return (
    <div className="rounded-2xl border border-lavender/40 bg-lavender-tint/60 p-4">
      <p className="flex items-center gap-2 font-semibold text-foreground">
        <LifeBuoy className="h-4 w-4 text-primary" /> You deserve support right now
      </p>
      <ul className="mt-2 space-y-1.5 text-sm">
        {CRISIS_LINES.map((line) => (
          <li key={line.label}>
            <a className="font-medium text-primary hover:underline" href={line.href}>
              {line.label}
            </a>{" "}
            <span className="text-muted-foreground">— {line.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CareSearch({ onBreathe }: { onBreathe: (technique: BreathingTechnique) => void }) {
  const model = useLocalModel();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CareMatch[]>([]);
  const crisis = needsCrisisSupport(query);

  useEffect(() => {
    let live = true;
    const handle = window.setTimeout(async () => {
      const matches = await searchSelfCare(query, 4).catch(() => []);
      if (live) setResults(matches);
    }, 180);
    return () => {
      live = false;
      window.clearTimeout(handle);
    };
  }, [query, model.status]);

  const modelLabel =
    model.status === "ready"
      ? `On-device AI ready · ${LOCAL_MODEL.label}`
      : model.status === "loading"
        ? `Loading on-device AI · ${model.progress}%`
        : model.status === "unavailable"
          ? "Keyword search (on-device AI unavailable here)"
          : `On-device AI · ${LOCAL_MODEL.sizeMb} MB, downloads once`;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <label htmlFor="care-search" className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Ask PULSE
        </label>
        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="care-search"
            className="h-11 pl-9"
            placeholder="What's going on? e.g. I can't focus after lunch"
            value={query}
            onFocus={() => loadLocalModel().catch(() => undefined)}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Cpu className="h-3.5 w-3.5" /> {modelLabel}
          </span>
          <span className="text-xs text-muted-foreground">· Your words stay on this device.</span>
        </div>
        {!query && (
          <div className="mt-3 flex flex-wrap gap-2">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                className="rounded-full border border-border bg-surface/60 px-3 py-1 text-xs hover:bg-surface"
                onClick={() => {
                  loadLocalModel().catch(() => undefined);
                  setQuery(example);
                }}
              >
                {example}
              </button>
            ))}
          </div>
        )}
      </div>
      {crisis && <CrisisCard />}
      {query && results.length === 0 && !crisis && (
        <p className="text-sm text-muted-foreground">Nothing matched yet. Try describing how it feels, or browse the topics below.</p>
      )}
      {results.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {results.map((match) => (
            <ResourceCard key={match.resource.id} resource={match.resource} onBreathe={onBreathe} />
          ))}
        </div>
      )}
    </div>
  );
}
