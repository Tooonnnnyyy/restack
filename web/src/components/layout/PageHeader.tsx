/**
 * [INPUT]: none
 * [OUTPUT]: provides PageHeader({ title, subtitle, action })
 * [POS]: page title block of web/src/components/layout, ported 1:1 from PageHeader-DWMYU4Uj.js; every inner page opens with it
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { ReactNode } from "react";

export function PageHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-primary sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-xl text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
