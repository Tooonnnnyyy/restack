/**
 * [INPUT]: depends on PageHeader, BreathingPlayer, CareSearch/CrisisCard, ResourceCard, the self-care library, entities.SavedResource
 * [OUTPUT]: provides BreathePage
 * [POS]: the DP Breath hub inside PULSE (route /breathe): guided breathing, "Ask PULSE" on-device search,
 *        topic library and saved items, with support lines always one tap away
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { entities } from "@/data/entities";
import type { BreathingTechnique } from "@/data/types";
import { cn } from "@/lib/utils";
import { BreathingPlayer } from "@/features/breathe/BreathingPlayer";
import { CareSearch, CrisisCard } from "@/features/breathe/CareSearch";
import { ResourceCard } from "@/features/breathe/ResourceCard";
import { CATEGORIES, SELF_CARE_LIBRARY, type CareCategory } from "@/features/breathe/library";

export function BreathePage() {
  const [technique, setTechnique] = useState<BreathingTechnique>("box");
  const [category, setCategory] = useState<CareCategory>("breathe");
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const playerRef = useRef<HTMLDivElement>(null);

  const loadSaved = useCallback(async () => {
    const rows = await entities.SavedResource.list("-saved_at", 100).catch(() => []);
    setSavedIds(new Set(rows.map((r) => r.resource_id)));
  }, []);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  const breathe = (next: BreathingTechnique) => {
    setTechnique(next);
    playerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const topic = SELF_CARE_LIBRARY.filter((r) => r.category === category);
  const saved = SELF_CARE_LIBRARY.filter((r) => savedIds.has(r.id));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="Breathe"
        subtitle="One calm place for sleep, focus, anxiety and the heavy days. Search runs on a small model inside the app, so what you type never leaves your device."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <CareSearch onBreathe={breathe} />
        <div ref={playerRef}>
          <BreathingPlayer initial={technique} />
        </div>
      </div>

      <section className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Browse by topic</p>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setCategory(c.key)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                c.key === category ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-surface",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{CATEGORIES.find((c) => c.key === category)?.blurb}</p>
        {category === "support" && <CrisisCard />}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {topic.map((r) => (
            <ResourceCard key={r.id} resource={r} onBreathe={breathe} saved={savedIds.has(r.id)} onSavedChange={loadSaved} />
          ))}
        </div>
      </section>

      {saved.length > 0 && (
        <section className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Saved</p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {saved.map((r) => (
              <ResourceCard key={r.id} resource={r} onBreathe={breathe} saved onSavedChange={loadSaved} />
            ))}
          </div>
        </section>
      )}

      <p className="text-xs text-muted-foreground">
        PULSE offers general wellbeing information, not medical advice. If you might act on thoughts of harming yourself, call or text 988 now.
      </p>
    </div>
  );
}
