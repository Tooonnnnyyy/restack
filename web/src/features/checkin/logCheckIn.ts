/**
 * [INPUT]: depends on entities from @/data/entities, EnergyCheckIn from @/data/types, awardXp from @/features/gamification/xp
 * [OUTPUT]: provides logCheckIn and LogCheckInInput
 * [POS]: write helper of web/src/features/checkin; persists an EnergyCheckIn and awards checkin XP so Dashboard and Energy
 *        pages share one write path.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { entities } from "@/data/entities";
import type { EnergyCheckIn } from "@/data/types";
import { awardXp } from "@/features/gamification/xp";

export interface LogCheckInInput {
  energy_rating: number;
  focus_rating: number;
  reason?: string;
  recorded_at?: string;
  source?: string;
}

/** Saves an energy check-in row and awards checkin XP keyed to the new row id. */
export async function logCheckIn({
  energy_rating,
  focus_rating,
  reason = "",
  recorded_at = new Date().toISOString(),
  source = "manual",
}: LogCheckInInput): Promise<EnergyCheckIn> {
  const row = await entities.EnergyCheckIn.create({
    energy_rating,
    focus_rating,
    reason: reason.trim(),
    recorded_at,
    source,
  });
  await awardXp("checkin", { sourceId: row.id });
  return row;
}
