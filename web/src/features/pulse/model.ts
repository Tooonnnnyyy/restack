/**
 * [INPUT]: depends on row types from @/data/types
 * [OUTPUT]: provides the pure PULSE energy model (day windows, labels, chronotype curves, predictions, check-in adjustment,
 *           reminder windows) and the sample timetable and demo seed
 * [POS]: domain core of web/src/features/pulse, ported 1:1 from pulseData-CHiF4Fes.js (pure half). store.ts holds the I/O half.
 *        Minified exports: _=clamp b=hasEnergyProfile C=nearestPrediction d=DAY_WINDOWS f=ENERGY_LABELS_LONG g=adjustPredictions
 *        h=buildPredictions i=isSameDate m=checkedWindowsToday p=ENERGY_LABELS S=isSameDay t=asArray v=inferChronotype
 *        x=checkInEnergy5 y=dueReminderWindow
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type { AcademicTask, CalendarEvent, Chronotype, DayWindow, EnergyCheckIn, UserProfile } from "@/data/types";

/* ---------------------------------------------------------------- windows --- */
export interface DayWindowDef {
  key: DayWindow;
  label: string;
  hint: string;
  start: number;
  end: number;
}

export const DAY_WINDOWS: DayWindowDef[] = [
  { key: "morning", label: "Morning", hint: "6am – 11am", start: 6, end: 11 },
  { key: "midday", label: "Midday", hint: "11am – 2pm", start: 11, end: 14 },
  { key: "afternoon", label: "Afternoon", hint: "2pm – 6pm", start: 14, end: 18 },
  { key: "evening", label: "Evening", hint: "6pm – 11pm", start: 18, end: 23 },
];

export const ENERGY_LABELS: Record<number, string> = { 1: "Empty", 2: "Low", 3: "Steady", 4: "Good", 5: "Charged" };

export const ENERGY_LABELS_LONG: Record<number, string> = {
  1: "Running on empty",
  2: "Below my usual",
  3: "About normal",
  4: "Good energy",
  5: "Fully charged",
};

/* ---------------------------------------------------------------- helpers --- */
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const round1 = (value: number) => Math.round(value * 10) / 10;

/** "07:30" -> 7.5; falls back when the value cannot be parsed. */
export const parseClock = (value: string | null | undefined, fallback: number) => {
  const [h, m] = String(value ?? "").split(":").map(Number);
  return Number.isFinite(h) ? h + (Number.isFinite(m) ? m / 60 : 0) : fallback;
};

/** Base44 list results are sometimes wrapped as { items }. Our adapter returns arrays; kept for ported call sites. */
export const asArray = <T>(value: T[] | { items?: T[] } | null | undefined): T[] =>
  Array.isArray(value) ? value : (value?.items ?? []);

export function isSameDay(value: string | number | Date, other: string | number | Date = new Date()) {
  const a = new Date(value);
  const b = new Date(other);
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export const dateKey = (value: string | number | Date = new Date()) => {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const isSameDate = (a: string | number | Date, b: string | number | Date) => dateKey(a) === dateKey(b);

/* -------------------------------------------------------------- prediction --- */
export interface PredictionRow {
  hour: number;
  predicted_energy: number;
}

/** Hourly energy (1-10) from 07:00 for each chronotype, used until the student rates their own day parts. */
const CHRONOTYPE_CURVES: Record<Chronotype, number[]> = {
  morning_lark: [3, 4, 6, 8, 9, 9, 7, 5, 4, 5, 6, 7, 7, 6, 5, 4, 3],
  neutral: [3, 4, 5, 7, 8, 8, 8, 7, 6, 5, 5, 6, 7, 7, 6, 5, 4],
  night_owl: [2, 3, 3, 4, 5, 6, 6, 6, 5, 5, 6, 7, 8, 8, 7, 6, 5],
};

type ProfileLike = Partial<
  Pick<
    UserProfile,
    "chronotype" | "baseline_energy" | "wake_time" | "sleep_time" | "morning_energy" | "afternoon_energy" | "evening_energy"
  >
> | null | undefined;

export const hasEnergyProfile = (profile: ProfileLike) =>
  (["morning_energy", "afternoon_energy", "evening_energy"] as const).every(
    (k) => typeof profile?.[k] === "number" && (profile[k] as number) > 0,
  );

function interpolate(points: [number, number][], x: number) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    if (x <= x1) return y0 + ((x - x0) / Math.max(0.001, x1 - x0)) * (y1 - y0);
  }
  return points[points.length - 1][1];
}

function chronotypeCurve(profile: ProfileLike): PredictionRow[] {
  const curve = CHRONOTYPE_CURVES[profile?.chronotype as Chronotype] || CHRONOTYPE_CURVES.neutral;
  const shift = ((profile?.baseline_energy ?? 6) - 6) * 0.6;
  return curve.map((value, i) => ({ hour: i + 7, predicted_energy: round1(clamp(value + shift, 1, 10)) }));
}

/** Hourly prediction from the profile: day-part ratings (1-5) shaped around wake and sleep, else the chronotype curve. */
export function buildPredictions(profile: ProfileLike): PredictionRow[] {
  if (!hasEnergyProfile(profile)) return chronotypeCurve(profile);
  const wake = parseClock(profile?.wake_time, 7.5);
  const sleep = parseClock(profile?.sleep_time, 23);
  const morning = profile!.morning_energy as number;
  const afternoon = profile!.afternoon_energy as number;
  const evening = profile!.evening_energy as number;
  const end = Math.max(wake + 9, Math.min(sleep, 24));
  const points: [number, number][] = (
    [
      [wake, morning * 0.8],
      [wake + 2, morning],
      [13, (morning + afternoon) / 2 - 0.6],
      [15, afternoon],
      [19, evening],
      [end, Math.max(1, evening * 0.6)],
    ] as [number, number][]
  ).sort((a, b) => a[0] - b[0]);
  const rows: PredictionRow[] = [];
  for (let hour = Math.floor(wake); hour < Math.ceil(end); hour += 1) {
    rows.push({ hour, predicted_energy: round1(clamp(interpolate(points, hour) * 2, 1, 10)) });
  }
  return rows;
}

export function nearestPrediction(rows: PredictionRow[] = [], hour: number) {
  return rows.length
    ? rows.reduce((best, row) => (Math.abs(row.hour - hour) < Math.abs(best.hour - hour) ? row : best)).predicted_energy
    : null;
}

/** Check-in energy on the 1-5 scale; legacy rows store energy_level on 1-10. */
export function checkInEnergy5(checkIn: Partial<EnergyCheckIn> | null | undefined) {
  if (typeof checkIn?.energy_rating === "number") return clamp(Math.round(checkIn.energy_rating), 1, 5);
  if (typeof checkIn?.energy_level === "number") return clamp(Math.round(checkIn.energy_level / 2), 1, 5);
  return null;
}

export interface AdjustedPrediction {
  rows: PredictionRow[];
  samples: number;
  adjusted: boolean;
  confidence: number;
  meanGap: number;
}

/** Nudges the curve toward what check-ins actually reported: a shrunk mean shift plus a Gaussian-weighted local shift. */
export function adjustPredictions(rows: PredictionRow[] = [], checkIns: Partial<EnergyCheckIn>[] = []): AdjustedPrediction {
  const samples: { hour: number; actual: number; predicted: number }[] = [];
  for (const checkIn of checkIns) {
    const energy = checkInEnergy5(checkIn);
    if (!energy || !checkIn?.recorded_at) continue;
    const hour = new Date(checkIn.recorded_at).getHours();
    const predicted = nearestPrediction(rows, hour);
    if (predicted != null) samples.push({ hour, actual: energy * 2, predicted });
  }
  if (samples.length < 2) {
    return { rows, samples: samples.length, adjusted: false, confidence: samples.length ? 0.3 : 0.2, meanGap: 0 };
  }
  const meanGap = samples.reduce((sum, s) => sum + (s.actual - s.predicted), 0) / samples.length;
  const shift = clamp(meanGap, -2, 2) * (samples.length / (samples.length + 4));
  return {
    rows: rows.map(({ hour, predicted_energy }) => {
      let weight = 0;
      let weighted = 0;
      for (const s of samples) {
        const w = Math.exp(-((hour - s.hour) ** 2) / (4.4 * 2.2));
        weight += w;
        weighted += w * (s.actual - s.predicted - shift);
      }
      const local = weight ? (weighted / weight) * 0.5 : 0;
      return { hour, predicted_energy: round1(clamp(predicted_energy + clamp(shift + local, -3, 3), 1, 10)) };
    }),
    samples: samples.length,
    adjusted: true,
    confidence: Math.min(0.9, 0.35 + samples.length * 0.05),
    meanGap: round1(meanGap * 10),
  };
}

/** The current day window if its reminder is on and nothing was logged in it today, else null. */
export function dueReminderWindow(
  profile: Partial<UserProfile> | null | undefined,
  checkIns: Partial<EnergyCheckIn>[] = [],
  now: Date = new Date(),
) {
  if (!profile) return null;
  const hour = now.getHours() + now.getMinutes() / 60;
  const window = DAY_WINDOWS.find((w) => hour >= w.start && hour < w.end);
  if (!window) return null;
  if ((profile as Record<string, unknown>)[`reminder_${window.key}`] === false) return null;
  const logged = checkIns.some((c) => {
    if (!c.recorded_at || !isSameDay(c.recorded_at, now)) return false;
    const h = new Date(c.recorded_at).getHours();
    return h >= window.start && h < window.end;
  });
  return logged ? null : window;
}

export function checkedWindowsToday(checkIns: Partial<EnergyCheckIn>[] = [], now: Date = new Date()) {
  return DAY_WINDOWS.filter((w) =>
    checkIns.some((c) => {
      if (!c.recorded_at || !isSameDay(c.recorded_at, now)) return false;
      const h = new Date(c.recorded_at).getHours();
      return h >= w.start && h < w.end;
    }),
  ).map((w) => w.key);
}

export function inferChronotype(morning: number, _afternoon: number, evening: number): Chronotype {
  return morning >= evening + 1 ? "morning_lark" : evening >= morning + 1 ? "night_owl" : "neutral";
}

/* -------------------------------------------------------- sample timetable --- */
const CAMPUS_BUILDINGS: Record<string, string> = {
  LEES: "200 Lees, Faculty of Health Sciences",
  STM: "STEM Complex",
  CRX: "Learning Crossroads",
  MRT: "Morisset Hall / Morisset Library",
  MNT: "Montpetit Hall",
  FSS: "Social Sciences Building",
  TBT: "Tabaret Hall",
  LMX: "Lamoureux Hall",
};
const formatLocation = (code: string) => `${code} — ${CAMPUS_BUILDINGS[code]}`;

export const SAMPLE_COURSES = [
  { code: "ANP 1111", name: "Essentials of Human Anatomy and Physiology I" },
  { code: "BIO 1141", name: "Introduction to Cell and Molecular Biology" },
  { code: "CHM 1321", name: "Organic Chemistry I" },
  { code: "HSS 1101", name: "Determinants of Health" },
  { code: "PSY 1101", name: "Introduction to Psychology: Foundations" },
];
export const SAMPLE_NOTE = "Demo calendar — sample timetable, not a real registration.";
const courseName = (code: string) => SAMPLE_COURSES.find((c) => c.code === code)?.name;

// [weekday (0=Mon), startH, startM, endH, endM, title, type, building, course]
const SAMPLE_WEEK: [number, number, number, number, number, string, string, string, string | null][] = [
  [0, 8, 30, 10, 0, "ANP 1111 — Lecture", "class", "LEES", "ANP 1111"],
  [0, 10, 30, 11, 30, "HSS 1101 — Lecture", "class", "LEES", "HSS 1101"],
  [0, 12, 0, 12, 45, "Lunch break", "personal", "MNT", null],
  [0, 14, 0, 17, 0, "CHM 1321 — Laboratory", "class", "STM", "CHM 1321"],
  [1, 10, 0, 11, 30, "BIO 1141 — Lecture", "class", "STM", "BIO 1141"],
  [1, 13, 0, 14, 0, "BIO 1141 — Tutorial", "class", "MNT", "BIO 1141"],
  [1, 15, 0, 16, 0, "Independent study", "study", "MRT", null],
  [2, 9, 0, 10, 0, "PSY 1101 — Lecture", "class", "FSS", "PSY 1101"],
  [2, 11, 30, 13, 0, "CHM 1321 — Lecture", "class", "STM", "CHM 1321"],
  [2, 14, 30, 15, 30, "PSY 1101 — Tutorial", "class", "FSS", "PSY 1101"],
  [2, 18, 30, 20, 0, "Group study", "study", "LMX", null],
  [3, 8, 30, 10, 0, "ANP 1111 — Lecture", "class", "LEES", "ANP 1111"],
  [3, 10, 30, 12, 30, "ANP 1111 — Laboratory", "class", "LEES", "ANP 1111"],
  [3, 14, 0, 15, 0, "HSS 1101 — Tutorial", "class", "TBT", "HSS 1101"],
  [3, 16, 0, 17, 30, "Organic chemistry study session", "study", "MRT", "CHM 1321"],
  [4, 9, 0, 10, 30, "BIO 1141 — Lecture", "class", "STM", "BIO 1141"],
  [4, 11, 0, 12, 0, "Independent study", "study", "MRT", null],
  [4, 13, 30, 15, 0, "PSY 1101 — Lecture", "class", "FSS", "PSY 1101"],
  [4, 16, 0, 17, 0, "Group study", "study", "CRX", null],
];

export function weekStart(value: Date = new Date()) {
  const d = new Date(value);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export function sampleTimetable({ weeks = 2, from = new Date() }: { weeks?: number; from?: Date } = {}): Partial<CalendarEvent>[] {
  const monday = weekStart(from);
  const rows: Partial<CalendarEvent>[] = [];
  for (let week = 0; week < weeks; week += 1) {
    for (const [day, sh, sm, eh, em, title, type, building, course] of SAMPLE_WEEK) {
      const start = new Date(monday);
      start.setDate(start.getDate() + week * 7 + day);
      start.setHours(sh, sm, 0, 0);
      const end = new Date(start);
      end.setHours(eh, em, 0, 0);
      rows.push({
        title,
        event_type: type,
        location: formatLocation(building),
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        source: "sample",
        notes: course ? `${courseName(course)} · ${SAMPLE_NOTE}` : SAMPLE_NOTE,
      });
    }
  }
  return rows;
}

/* --------------------------------------------------------------- demo seed --- */
const at = (hour: number, minute = 0, dayOffset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};
const endOfDay = (dayOffset: number) => at(23, 59, dayOffset);

export const DEMO_PROFILE: Partial<UserProfile> = {
  display_name: "Maya Chen",
  university: "University of Toronto",
  program: "Cognitive Science",
  year_of_study: "2nd year",
  chronotype: "morning_lark",
  baseline_energy: 6,
  wake_time: "07:30",
  sleep_time: "23:30",
  morning_energy: 4,
  afternoon_energy: 3,
  evening_energy: 2,
  study_periods: ["morning", "afternoon"],
  reminder_morning: true,
  reminder_midday: true,
  reminder_afternoon: true,
  reminder_evening: true,
};

export function demoSeed() {
  const tasks: Partial<AcademicTask>[] = [
    {
      title: "Problem set 4 — alkenes and stereochemistry",
      course: "CHM 1321",
      course_name: "Organic Chemistry I",
      assessment_type: "assignment",
      description: "Questions 1–8 on alkene reactions and stereochemistry.",
      cognitive_demand: "high",
      duration_minutes: 90,
      deadline: endOfDay(0),
      status: "todo",
    },
    {
      title: "Active recall — upper limb muscles",
      course: "ANP 1111",
      course_name: "Essentials of Human Anatomy and Physiology I",
      assessment_type: "quiz",
      description: "Self-quiz from the muscle tables, then re-test the misses.",
      cognitive_demand: "high",
      duration_minutes: 45,
      deadline: endOfDay(1),
      status: "todo",
    },
    {
      title: "Review lecture notes — transcription",
      course: "BIO 1141",
      course_name: "Introduction to Cell and Molecular Biology",
      assessment_type: "reading",
      description: "Rewrite the transcription section in your own words.",
      cognitive_demand: "medium",
      duration_minutes: 40,
      deadline: endOfDay(2),
      status: "todo",
    },
    {
      title: "Organize research references",
      course: "HSS 1101",
      course_name: "Determinants of Health",
      assessment_type: "project",
      description: "Group the policy-brief sources and tag the ones you'll cite.",
      cognitive_demand: "low",
      duration_minutes: 35,
      deadline: endOfDay(4),
      status: "todo",
    },
    {
      title: "Midterm prep — memory and learning",
      course: "PSY 1101",
      course_name: "Introduction to Psychology: Foundations",
      assessment_type: "midterm",
      description: "Practice questions across the memory and learning units.",
      cognitive_demand: "high",
      duration_minutes: 120,
      deadline: endOfDay(5),
      status: "todo",
    },
    {
      title: "Lab report — extraction experiment",
      course: "CHM 1321",
      course_name: "Organic Chemistry I",
      assessment_type: "lab",
      description: "Write up the procedure, observations and yield calculation.",
      cognitive_demand: "high",
      duration_minutes: 75,
      deadline: endOfDay(6),
      status: "todo",
    },
  ];
  const events: Partial<CalendarEvent>[] = [
    { title: "PSY210 Lecture", event_type: "class", location: "Sidney Smith 2101", start_time: at(10, 0), end_time: at(11, 30) },
    { title: "STA220 Tutorial", event_type: "class", location: "Bahen 1170", start_time: at(14, 0), end_time: at(15, 0) },
    { title: "COG250 study group", event_type: "study", location: "Robarts 4th floor", start_time: at(18, 0), end_time: at(19, 0) },
  ];
  const checkIns: Partial<EnergyCheckIn>[] = [
    { energy_rating: 4, focus_rating: 4, reason: "Slept well, lecture felt easy.", recorded_at: at(15, 40) },
    { energy_rating: 2, focus_rating: 2, reason: "Post-lunch dip.", recorded_at: at(13, 30, -1) },
    { energy_rating: 5, focus_rating: 4, reason: "Morning study block was great.", recorded_at: at(9, 0, -2) },
  ];
  return { profile: DEMO_PROFILE, tasks, events, checkIns };
}
