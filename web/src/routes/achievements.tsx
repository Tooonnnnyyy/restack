/**
 * [INPUT]: depends on useEffect/useRef from react, toast from sonner, PageHeader from @/components/layout/PageHeader,
 *          useGamification from @/features/gamification/useGamification, syncGamification/todayKey from @/features/gamification/xp,
 *          and AchievementCard/ActivityCalendar/LevelSummaryCard/RecentXpCard from @/features/achievements/*
 * [OUTPUT]: provides AchievementsPage
 * [POS]: /achievements route of web/src/routes, ported 1:1 from achievements-C38N6Y5M.js; syncs historical XP on mount
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { useGamification } from "@/features/gamification/useGamification";
import { syncGamification, todayKey } from "@/features/gamification/xp";
import { AchievementCard } from "@/features/achievements/AchievementCard";
import { ActivityCalendar } from "@/features/achievements/ActivityCalendar";
import { LevelSummaryCard } from "@/features/achievements/LevelSummaryCard";
import { RecentXpCard } from "@/features/achievements/RecentXpCard";

export function AchievementsPage() {
  const { gamification, refresh, restDay } = useGamification();
  const syncedRef = useRef(false);

  useEffect(() => {
    if (syncedRef.current) return;
    syncedRef.current = true;
    syncGamification(todayKey())
      .then(() => refresh())
      .catch((error) => console.error(error));
  }, [refresh]);

  const handleRestDay = async () => {
    const result = await restDay();
    toast[result?.ok ? "success" : "message"](result?.message ?? "Rest day updated");
  };

  if (!gamification) {
    return (
      <div className="space-y-5">
        <PageHeader title="Achievements" subtitle="Loading your progress…" />
        <div className="h-40 animate-pulse rounded-2xl bg-surface" />
      </div>
    );
  }

  const unlockedCount = gamification.achievements.filter((a) => a.unlocked).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Achievements"
        subtitle="Consistency, not hours. Each badge comes from work you actually finished."
      />

      <LevelSummaryCard
        gamification={gamification}
        unlockedCount={unlockedCount}
        onRestDay={handleRestDay}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5">
          <ActivityCalendar days={gamification.days} />
          <RecentXpCard recent={gamification.recent} />
        </div>

        <div className="lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2">
            {gamification.achievements.map((achievement) => (
              <AchievementCard key={achievement.key} achievement={achievement} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
