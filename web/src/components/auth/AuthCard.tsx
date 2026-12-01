/**
 * [INPUT]: depends on react
 * [OUTPUT]: provides AuthCard({ icon, title, subtitle, footer, children })
 * [POS]: centered screen frame of web/src/components/auth, ported from index-CAfsxMoy.js (Td); wraps login, register, forgot-password, and reset-password
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { ComponentType, ReactNode } from "react";

export interface AuthCardProps {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
  title: string;
  subtitle?: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function AuthCard({ icon: Icon, title, subtitle, footer, children }: AuthCardProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8 text-foreground">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary">
            <Icon className="h-7 w-7 text-primary-foreground" aria-hidden="true" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="rounded-2xl border border-border bg-card p-8 text-card-foreground shadow-sm">{children}</div>
        {footer && <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>}
      </div>
    </div>
  );
}
