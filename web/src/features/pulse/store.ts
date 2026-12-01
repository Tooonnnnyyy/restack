/**
 * [INPUT]: depends on entities from @/data/entities, the pure model from ./model and the body signal from @/features/health
 * [OUTPUT]: provides getProfile, ensureProfile, refreshPredictions, loadDashboard, loadDemoData,
 *           ensureDemoCalendar, reconnectDemoCalendar, disconnectDemoCalendar
 * [POS]: I/O half of web/src/features/pulse, ported 1:1 from pulseData-CHiF4Fes.js.
 *        Minified exports: a=loadDashboard c=disconnectDemoCalendar l=ensureDemoCalendar n=ensureProfile o=loadDemoData
 *        r=getProfile s=refreshPredictions u=reconnectDemoCalendar
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { entities } from "@/data/entities";
import type { AcademicTask, CalendarEvent, EnergyCheckIn, EnergyPrediction, TaskFeedback, UserProfile } from "@/data/types";
import { adjustPredictions, buildPredictions, dateKey, demoSeed, isSameDate, isSameDay, sampleTimetable } from "./model";
import { applyBodySignal } from "@/features/health/readiness";
import { loadReadiness } from "@/features/health/store";

/* ------------------------------------------------------------------ locks --- */
// React StrictMode and parallel cards call these at the same time; one in-flight promise per key keeps them idempotent.
const inflight = new Map<string, Promise<unknown>>();
function single<T>(key: string, run: () => Promise<T>): Promise<T> {
  const running = inflight.get(key) as Promise<T> | undefined;
  if (running) return running;
  const next = run().finally(() => inflight.delete(key));
  inflight.set(key, next);
  return next;
}

/* ---------------------------------------------------------------- profile --- */
export async function getProfile(): Promise<UserProfile | null> {
  return (await entities.UserProfile.list("-created_date", 5))[0] ?? null;
}

export function ensureProfile(user?: { full_name?: string | null } | null): Promise<UserProfile> {
  return single("profile", () => createProfileOnce(user));
}

async function createProfileOnce(user?: { full_name?: string | null } | null): Promise<UserProfile> {
  const existing = await getProfile();
  if (existing) return existing;
  try {
    return await entities.UserProfile.create({
      display_name: user?.full_name || "Student",
      chronotype: "neutral",
      baseline_energy: 6,
      wake_time: "07:30",
      sleep_time: "23:30",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
    });
  } catch (error) {
    // Two tabs racing on first load: the unique user_id index keeps one row; read it back.
    const raced = await getProfile();
    if (raced) return raced;
    throw error;
  }
}

/* ----------------------------------------------------------- demo calendar --- */
const removeSampleEvents = () => entities.CalendarEvent.deleteMany({ source: "sample" });
const createSampleEvents = () => entities.CalendarEvent.bulkCreate(sampleTimetable());
const setDemoConnected = (profile: UserProfile | null, connected: boolean) =>
  profile?.id ? entities.UserProfile.update(profile.id, { demo_calendar_connected: connected }) : null;

/** New students get the sample timetable until they turn it off or connect a real calendar. */
export function ensureDemoCalendar(profile: UserProfile | null) {
  return single("demo-calendar", () => seedDemoCalendarOnce(profile));
}

async function seedDemoCalendarOnce(profile: UserProfile | null) {
  if (profile?.demo_calendar_connected === false) return false;
  if (profile?.demo_calendar_connected !== true) {
    const existing = await entities.CalendarEvent.filter({ source: "sample" }, { limit: 1 });
    if (!existing.length) await createSampleEvents();
    await setDemoConnected(profile, true);
  }
  return true;
}

export async function reconnectDemoCalendar(profile: UserProfile | null) {
  await removeSampleEvents();
  await createSampleEvents();
  await setDemoConnected(profile, true);
}

export async function disconnectDemoCalendar(profile: UserProfile | null) {
  await removeSampleEvents();
  await setDemoConnected(profile, false);
}

/* ------------------------------------------------------------- predictions --- */
/** Today's hourly prediction, cached in energy_predictions and rewritten only when the model output moved. */
export function refreshPredictions(profile: UserProfile | null, checkIns: EnergyCheckIn[] = []) {
  return single("predictions", () => writePredictions(profile, checkIns));
}

async function writePredictions(profile: UserProfile | null, checkIns: EnergyCheckIn[]) {
  const today = dateKey();
  const adjusted = adjustPredictions(buildPredictions(profile), checkIns);
  const readiness = await loadReadiness().catch(() => null);
  const rows = applyBodySignal(adjusted.rows, readiness);
  const confidence = Math.min(0.95, adjusted.confidence + (readiness ? 0.1 * readiness.confidence : 0));
  const next = rows.map((row) => ({ ...row, prediction_date: today, confidence, source: "model" }));
  if (!next.length) return [] as Pick<EnergyPrediction, "hour" | "predicted_energy">[];
  const stored = await entities.EnergyPrediction.filter({ prediction_date: today });
  const unchanged =
    stored.length === next.length &&
    next.every((row) => {
      const match = stored.find((s) => s.hour === row.hour);
      return match && Math.abs((match.predicted_energy ?? 0) - row.predicted_energy) < 0.06;
    });
  if (unchanged) return [...stored].sort((a, b) => a.hour - b.hour);
  if (stored.length) await entities.EnergyPrediction.deleteMany({ prediction_date: today });
  const created = await entities.EnergyPrediction.bulkCreate(next);
  return (created.length ? created : next).sort((a, b) => a.hour - b.hour);
}

/* --------------------------------------------------------------- dashboard --- */
export interface DashboardData {
  profile: UserProfile | null;
  tasks: AcademicTask[];
  events: CalendarEvent[];
  tomorrowEvents: CalendarEvent[];
  predictions: Pick<EnergyPrediction, "hour" | "predicted_energy">[];
  checkIns: EnergyCheckIn[];
  todayCheckIns: EnergyCheckIn[];
  checkIn: EnergyCheckIn | null;
  isDemo: boolean;
}

export async function loadDashboard(): Promise<DashboardData> {
  const profile = await ensureProfile();
  await ensureDemoCalendar(profile);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const endOfTomorrow = new Date(startOfToday.getTime() + 2 * 864e5);
  const [tasks, events, checkIns] = await Promise.all([
    entities.AcademicTask.list("-created_date", 200),
    entities.CalendarEvent.filter(
      { start_time: { $gte: startOfToday.toISOString(), $lt: endOfTomorrow.toISOString() } },
      { limit: 300 },
    ),
    entities.EnergyCheckIn.list("-recorded_at", 200),
  ]);
  const predictions = await refreshPredictions(profile, checkIns);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const todayCheckIns = checkIns.filter((c) => isSameDay(c.recorded_at, new Date()));
  return {
    profile,
    tasks,
    events: events.filter((e) => isSameDate(e.start_time, new Date())),
    tomorrowEvents: events.filter((e) => isSameDate(e.start_time, tomorrow)),
    predictions,
    checkIns,
    todayCheckIns,
    checkIn: todayCheckIns[0] ?? null,
    isDemo: !!profile?.is_demo,
  };
}

/* ---------------------------------------------------------------- demo data --- */
const daysAgoAt = (days: number, hour = 19) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 30, 0, 0);
  return d.toISOString();
};

/** Fills the account with the Maya Chen demo story (profile, tasks, events, check-ins, logged sessions). */
export async function loadDemoData(user?: { full_name?: string | null } | null) {
  const seed = demoSeed();
  const profile = { ...seed.profile, is_demo: true };
  const existing = await getProfile();
  if (existing) await entities.UserProfile.update(existing.id, profile);
  else await entities.UserProfile.create({ ...profile, display_name: profile.display_name || user?.full_name || "Student" });

  const finished: Partial<AcademicTask>[] = [
    {
      title: "Lab report — BIO 1141",
      course: "BIO 1141",
      course_name: "Introduction to Cell and Molecular Biology",
      assessment_type: "lab",
      cognitive_demand: "high",
      duration_minutes: 110,
      deadline: daysAgoAt(1, 23),
      status: "done",
      completed_at: daysAgoAt(1, 20),
    },
    {
      title: "Reading response — HSS 1101",
      course: "HSS 1101",
      course_name: "Determinants of Health",
      assessment_type: "reading",
      cognitive_demand: "low",
      duration_minutes: 35,
      deadline: daysAgoAt(2, 23),
      status: "done",
      completed_at: daysAgoAt(2, 18),
    },
  ];
  const feedback: Partial<TaskFeedback>[] = [
    {
      task_title: "Lab report — BIO 1141",
      course: "BIO 1141",
      completed: true,
      estimated_minutes: 110,
      energy_before: 8,
      energy_after: 4,
      focus_rating: 4,
      difficulty_rating: 4,
      difficulty_felt: "harder",
      minutes_spent: 140,
      notes: "Good block in the morning, faded near the end.",
      recorded_at: daysAgoAt(1, 20),
    },
    {
      task_title: "Lab report — BIO 1141",
      course: "BIO 1141",
      completed: true,
      estimated_minutes: 110,
      energy_before: 7,
      energy_after: 5,
      focus_rating: 4,
      difficulty_rating: 3,
      difficulty_felt: "as_expected",
      minutes_spent: 125,
      notes: "Second write-up went faster once the format was familiar.",
      recorded_at: daysAgoAt(8, 19),
    },
    {
      task_title: "Reading response — HSS 1101",
      course: "HSS 1101",
      completed: true,
      estimated_minutes: 35,
      energy_before: 5,
      energy_after: 4,
      focus_rating: 3,
      difficulty_rating: 2,
      difficulty_felt: "easier",
      minutes_spent: 35,
      notes: "Easy win after a club meeting.",
      recorded_at: daysAgoAt(2, 18),
    },
  ];
  await entities.AcademicTask.bulkCreate([...seed.tasks, ...finished]);
  await entities.CalendarEvent.bulkCreate(seed.events);
  await entities.EnergyCheckIn.bulkCreate(seed.checkIns.map((c) => ({ ...c, source: "demo" })));
  await entities.TaskFeedback.bulkCreate(feedback);
}
