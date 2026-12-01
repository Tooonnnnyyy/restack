/**
 * [INPUT]: depends on supabase/isCloud, entities.UserProfile, ensureProfile
 * [OUTPUT]: provides isPro(profile), startTrial(), PRO_FEATURES, PRICE
 * [POS]: entitlement logic of web/src/features/pro. Cloud mode grants the trial through the pulse_start_trial RPC
 *        (the database refuses client writes to plan columns); local mode stores it on the device profile.
 *        Real payment is not wired: Pro is a one-time 14-day trial until a payment provider is connected.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { isCloud, supabase } from "@/data/supabase";
import { entities } from "@/data/entities";
import type { UserProfile } from "@/data/types";
import { ensureProfile } from "@/features/pulse/store";

export const PRICE = { monthly: 3, currency: "CAD", lifestackMonthly: 9.99 };

export const PRO_FEATURES = [
  { title: "Body-aware planning", detail: "Apple Watch sleep, HRV and resting heart rate reshape every day's energy curve." },
  { title: "Two-way calendar sync", detail: "Google Calendar in and out, plus Apple Calendar export with reminders." },
  { title: "Crash re-plan", detail: "One tap when energy drops: PULSE moves deep work to your next good window." },
  { title: "On-device companion", detail: "Ask for help in plain words; the model runs on your device, nothing is uploaded." },
  { title: "Full insights", detail: "Estimate accuracy, completion by energy and 90-day trends." },
];

export const isPro = (profile: Pick<UserProfile, "plan" | "pro_until"> | null | undefined) =>
  profile?.plan === "pro" && (!profile.pro_until || new Date(profile.pro_until) > new Date());

export async function startTrial(): Promise<UserProfile> {
  if (isCloud) {
    const { error } = await supabase!.rpc("pulse_start_trial");
    if (error) throw new Error(error.message.includes("trial already used") ? "Your free trial was already used." : error.message);
    return ensureProfile();
  }
  const profile = await ensureProfile();
  if (profile.trial_used) throw new Error("Your free trial was already used.");
  const now = new Date();
  return entities.UserProfile.update(profile.id, {
    plan: "pro",
    pro_since: now.toISOString(),
    pro_until: new Date(now.getTime() + 14 * 864e5).toISOString(),
    trial_used: true,
  });
}
