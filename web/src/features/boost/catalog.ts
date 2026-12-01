/**
 * [INPUT]: none
 * [OUTPUT]: provides FATIGUE_STYLES, BOOST_CATEGORIES, BOOST_ACTIVITIES and their types
 * [POS]: static activity catalog of web/src/features/boost, ported 1:1 from boost-Bpi4ll7_.js
 *        (minified exports: r=FATIGUE_STYLES, n=BOOST_CATEGORIES, t=BOOST_ACTIVITIES); consumed by activities.ts.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
export type FatigueStyle = "mental" | "physical" | "sleepy" | "motivation";

export type BoostCategory = "movement" | "rest" | "food" | "daylight" | "sensory" | "social" | "custom";

export interface BoostActivity {
  key: string;
  name: string;
  category: BoostCategory;
  minutes: number;
  styles: FatigueStyle[];
  detail: string;
  caution?: string;
  isCustom?: boolean;
}

export const FATIGUE_STYLES: Record<FatigueStyle, string> = {
  mental: "Mentally drained",
  physical: "Physically tired",
  sleepy: "Sleepy",
  motivation: "Low motivation",
};

export const BOOST_CATEGORIES: Record<BoostCategory, string> = {
  movement: "Movement",
  rest: "Rest",
  food: "Food & drink",
  daylight: "Daylight & outdoors",
  sensory: "Senses & space",
  social: "People",
  custom: "Your own",
};

export const BOOST_ACTIVITIES: BoostActivity[] = [
  {
    key: "walk_short",
    name: "Short walk outside",
    category: "movement",
    minutes: 10,
    styles: ["mental", "sleepy", "motivation"],
    detail: "Ten minutes at an easy pace, ideally outdoors rather than around the building.",
  },
  {
    key: "daylight",
    name: "Get some daylight",
    category: "daylight",
    minutes: 10,
    styles: ["sleepy", "mental"],
    detail: "Step outside or sit by a window with the screen off.",
  },
  {
    key: "stretch",
    name: "Stretch",
    category: "movement",
    minutes: 8,
    styles: ["physical", "mental"],
    detail: "Neck, shoulders, back and hips — whatever has been holding still.",
  },
  {
    key: "water",
    name: "Drink a glass of water",
    category: "food",
    minutes: 5,
    styles: ["mental", "physical"],
    detail: "Quick, and easy to forget during a long study block.",
  },
  {
    key: "screen_break",
    name: "Screen-free break",
    category: "sensory",
    minutes: 15,
    styles: ["mental", "sleepy"],
    detail: "No phone, no laptop. Sit, look out a window, or just be still.",
  },
  {
    key: "breathing",
    name: "Brief breathing exercise",
    category: "rest",
    minutes: 5,
    styles: ["mental", "physical"],
    detail: "Slow, steady breaths for a few minutes. Useful when tension is the problem.",
  },
  {
    key: "music",
    name: "Listen to music",
    category: "sensory",
    minutes: 10,
    styles: ["motivation", "mental"],
    detail: "Something you like, with nothing else running at the same time.",
  },
  {
    key: "tidy",
    name: "Tidy your study space",
    category: "sensory",
    minutes: 10,
    styles: ["mental", "motivation"],
    detail: "Clear the desk you are about to sit at. Small, finishable, visible progress.",
  },
  {
    key: "nap",
    name: "Short nap",
    category: "rest",
    minutes: 20,
    styles: ["sleepy"],
    detail: "A short nap, with time afterwards to wake up properly.",
    caution: "Keep it short and leave a buffer before anything scheduled — waking up mid-commitment feels worse.",
  },
  {
    key: "walk_long",
    name: "Longer walk",
    category: "movement",
    minutes: 25,
    styles: ["mental", "sleepy", "motivation"],
    detail: "A proper loop, long enough that you stop thinking about the task.",
  },
  {
    key: "light_exercise",
    name: "Light exercise session",
    category: "movement",
    minutes: 20,
    styles: ["physical", "motivation"],
    detail: "Something easy you already know how to do — no planning required.",
  },
  {
    key: "snack",
    name: "Eat a snack",
    category: "food",
    minutes: 10,
    styles: ["physical", "sleepy"],
    detail: "Only if you are actually hungry. Skipping meals is a common reason for an afternoon crash.",
  },
  {
    key: "away_from_work",
    name: "Break away from academic work",
    category: "rest",
    minutes: 20,
    styles: ["mental"],
    detail: "Physically leave the desk or the library. Not a different task in the same chair.",
  },
  {
    key: "workout",
    name: "Full workout",
    category: "movement",
    minutes: 45,
    styles: ["physical", "motivation"],
    detail: "Best when there is a real gap, not between two classes.",
  },
  {
    key: "outdoors",
    name: "Time outdoors",
    category: "daylight",
    minutes: 60,
    styles: ["mental", "sleepy"],
    detail: "A longer block outside — campus, a park, anywhere that is not a screen.",
  },
  {
    key: "cook",
    name: "Prepare a proper meal",
    category: "food",
    minutes: 40,
    styles: ["mental", "motivation"],
    detail: "Cooking is a break that also solves a physical need.",
  },
  {
    key: "long_break",
    name: "Longer recovery break",
    category: "rest",
    minutes: 45,
    styles: ["mental", "physical"],
    detail: "A real pause with nothing productive in it.",
  },
  {
    key: "small_start",
    name: "Start with a 5-minute task",
    category: "sensory",
    minutes: 5,
    styles: ["motivation"],
    detail: "When motivation is the blocker, the smallest possible start often beats resting.",
  },
];
