/**
 * [INPUT]: depends on getGamification, markRestDay, XP_EVENT and todayKey from ./xp
 * [OUTPUT]: provides useGamification() -> { gamification, loading, refresh, restDay }
 * [POS]: React read hook of web/src/features/gamification, ported from useGamification-UxKxUeQy.js.
 *        Re-reads whenever any award fires XP_EVENT, so every card stays in sync.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useCallback, useEffect, useState } from "react";
import { getGamification, markRestDay, todayKey, XP_EVENT } from "./xp";
import type { Gamification } from "./derive";

export function useGamification() {
  const [gamification, setGamification] = useState<Gamification | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setGamification(await getGamification(todayKey()));
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const onAward = () => refresh();
    window.addEventListener(XP_EVENT, onAward);
    return () => window.removeEventListener(XP_EVENT, onAward);
  }, [refresh]);

  const restDay = useCallback(async () => {
    const next = await markRestDay(todayKey());
    await refresh();
    return next;
  }, [refresh]);

  return { gamification, loading, refresh, restDay };
}
