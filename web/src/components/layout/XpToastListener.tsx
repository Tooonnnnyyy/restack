/**
 * [INPUT]: depends on react, lucide-react (Award, Sparkles, Zap), and XP_EVENT/XpBroadcast from @/features/gamification/xp
 * [OUTPUT]: provides XpToastListener — floating toast stack for XP awards, level-ups, and achievement unlocks
 * [POS]: gamification feedback overlay of web/src/components/layout, ported from _authed-_xE5hFjA.js; mounted inside AppShell
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useRef, useState } from "react";
import { Award, Sparkles, Zap } from "lucide-react";
import { XP_EVENT, type XpBroadcast } from "@/features/gamification/xp";

const KIND_TITLES: Record<XpBroadcast["kind"], string | null> = {
  unlock: "Achievement unlocked",
  level: "Level up",
  xp: null,
};

interface XpToastItem extends XpBroadcast {
  id: string;
}

export function XpToastListener() {
  const [toasts, setToasts] = useState<XpToastItem[]>([]);
  const timersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const timers = timersRef.current;
    const handleXpEvent = (event: Event) => {
      const detail = (event as CustomEvent<XpBroadcast | undefined>).detail;
      if (!detail) return;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, ...detail }]);
      const timerId = window.setTimeout(() => {
        timers.delete(timerId);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
      timers.add(timerId);
    };

    window.addEventListener(XP_EVENT, handleXpEvent);
    return () => {
      window.removeEventListener(XP_EVENT, handleXpEvent);
      for (const timerId of timers) window.clearTimeout(timerId);
      timers.clear();
    };
  }, []);

  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-24 right-4 z-50 flex flex-col items-end gap-2 md:bottom-6 md:right-6"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          className="animate-pulse-in rounded-2xl border border-teal/25 bg-card/95 px-3.5 py-2.5 shadow-lift backdrop-blur"
        >
          <div className="flex items-center gap-2.5">
            <span
              className={
                item.kind === "unlock"
                  ? "grid h-8 w-8 place-items-center rounded-full bg-lavender-tint"
                  : item.kind === "level"
                    ? "grid h-8 w-8 place-items-center rounded-full bg-primary"
                    : "grid h-8 w-8 place-items-center rounded-full bg-teal-tint"
              }
            >
              {item.kind === "unlock" ? (
                <Award className="h-4 w-4 text-lavender" />
              ) : item.kind === "level" ? (
                <Sparkles className="h-4 w-4 text-primary-foreground" />
              ) : (
                <Zap className="h-4 w-4 text-teal" />
              )}
            </span>
            <div>
              <p className="font-display text-sm font-bold text-primary">
                {item.kind === "xp" ? `+${item.xp} XP` : KIND_TITLES[item.kind]}
              </p>
              <p className="text-[11px] text-muted-foreground">{item.label}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
