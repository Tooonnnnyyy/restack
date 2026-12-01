/**
 * [INPUT]: depends on SelfCareResource/CATEGORIES from ./library, entities.SavedResource, shadcn Button
 * [OUTPUT]: provides ResourceCard({ resource, onBreathe, saved, onSavedChange })
 * [POS]: display unit of web/src/features/breathe; used by search results, topic lists and saved items
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useState } from "react";
import { Bookmark, BookmarkCheck, ChevronDown, ExternalLink, Timer, Wind } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { entities } from "@/data/entities";
import type { BreathingTechnique } from "@/data/types";
import { CATEGORIES, type SelfCareResource } from "./library";

export function ResourceCard({
  resource,
  onBreathe,
  saved = false,
  onSavedChange,
}: {
  resource: SelfCareResource;
  onBreathe?: (technique: BreathingTechnique) => void;
  saved?: boolean;
  onSavedChange?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [isSaved, setIsSaved] = useState(saved);
  const category = CATEGORIES.find((c) => c.key === resource.category);

  const toggleSave = async () => {
    try {
      if (isSaved) await entities.SavedResource.deleteMany({ resource_id: resource.id });
      else await entities.SavedResource.create({ resource_id: resource.id, note: null, saved_at: new Date().toISOString() });
      setIsSaved(!isSaved);
      onSavedChange?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save.");
    }
  };

  return (
    <article className="rounded-2xl border border-border bg-card p-4 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{category?.label}</p>
          <h3 className="mt-1 font-display text-base font-bold text-foreground">{resource.title}</h3>
        </div>
        <button type="button" onClick={toggleSave} aria-label={isSaved ? "Remove from saved" : "Save"} className="text-muted-foreground hover:text-primary">
          {isSaved ? <BookmarkCheck className="h-5 w-5 text-primary" /> : <Bookmark className="h-5 w-5" />}
        </button>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{resource.summary}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-teal-tint px-2 py-0.5 text-xs font-medium text-energy-high-ink">
          <Timer className="h-3 w-3" /> {resource.minutes} min
        </span>
        {resource.breathing && onBreathe && (
          <Button size="sm" variant="outline" onClick={() => onBreathe(resource.breathing!)}>
            <Wind /> Breathe with it
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => setOpen(!open)} aria-expanded={open}>
          <ChevronDown className={open ? "rotate-180 transition-transform" : "transition-transform"} /> Steps
        </Button>
      </div>
      {open && (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-foreground">
          {resource.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      <a
        href={resource.source.url}
        target="_blank"
        rel="noreferrer"
        className="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
      >
        Source: {resource.source.label} <ExternalLink className="h-3 w-3" />
      </a>
    </article>
  );
}
