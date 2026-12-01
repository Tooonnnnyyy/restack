/**
 * [INPUT]: depends on entities (CalendarConnection, CalendarEvent, UserProfile, AcademicTask), ./google, ./ics,
 *          disconnectDemoCalendar/getProfile from @/features/pulse/store
 * [OUTPUT]: provides syncGoogle(), importAppleEvents(events), importIcsFile(file), removeConnection(id), planExportItems(days), listConnections()
 * [POS]: orchestration of web/src/features/calendar. A connection owns its events: every sync replaces that
 *        connection's rows, so edits and deletions in Google or Apple Calendar show up in PULSE. The first real
 *        calendar switches off the sample timetable.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { entities } from "@/data/entities";
import type { CalendarConnection, CalendarEvent } from "@/data/types";
import { disconnectDemoCalendar, getProfile } from "@/features/pulse/store";
import { listGoogleEvents } from "./google";
import { parseIcs, type ExportItem } from "./ics";

const WINDOW_BACK_DAYS = 7;
const WINDOW_AHEAD_DAYS = 60;

const syncWindow = () => {
  const from = new Date(Date.now() - WINDOW_BACK_DAYS * 864e5);
  const to = new Date(Date.now() + WINDOW_AHEAD_DAYS * 864e5);
  return { from, to };
};

export const listConnections = () => entities.CalendarConnection.list("created_date", 20);

async function replaceEvents(connection: CalendarConnection, rows: Partial<CalendarEvent>[]) {
  await entities.CalendarEvent.deleteMany({ connection_id: connection.id });
  for (let i = 0; i < rows.length; i += 300) {
    await entities.CalendarEvent.bulkCreate(rows.slice(i, i + 300).map((r) => ({ ...r, connection_id: connection.id })));
  }
  await entities.CalendarConnection.update(connection.id, { last_synced_at: new Date().toISOString(), last_error: null });
  const profile = await getProfile();
  if (profile?.demo_calendar_connected !== false) await disconnectDemoCalendar(profile);
  return rows.length;
}

async function connectionFor(provider: "google" | "ics" | "apple", label: string) {
  const existing = (await listConnections()).find((c) => c.provider === provider && c.label === label);
  return existing ?? entities.CalendarConnection.create({ provider, label, ics_url: null, enabled: true });
}

export async function syncGoogle() {
  const { from, to } = syncWindow();
  const events = await listGoogleEvents(from, to);
  const connection = await connectionFor("google", "Google Calendar");
  return replaceEvents(connection, events);
}

export async function importIcsFile(file: File) {
  const { from, to } = syncWindow();
  const events = parseIcs(await file.text(), { from, to });
  const connection = await connectionFor("ics", file.name.replace(/\.ics$/i, "") || "Calendar file");
  return replaceEvents(connection, events);
}

/** Apple Calendar events delivered by the Apple bridge Shortcut (EventKit on the iPhone, all synced accounts). */
export async function importAppleEvents(
  events: Pick<CalendarEvent, "title" | "start_time" | "end_time" | "location" | "external_id">[],
  { replace }: { replace: boolean },
) {
  const connection = await connectionFor("apple", "Apple Calendar");
  if (!replace) {
    // Unverified link: add only events PULSE does not already have, never delete existing ones.
    const existing = new Set((await entities.CalendarEvent.filter({ connection_id: connection.id }, { limit: 2000 })).map((e) => e.external_id));
    const fresh = events.filter((e) => !existing.has(e.external_id));
    if (fresh.length) {
      await entities.CalendarEvent.bulkCreate(
        fresh.map((e) => ({ ...e, all_day: false, notes: null, source: "apple" as const, connection_id: connection.id, event_type: "personal" })),
      );
    }
    return fresh.length;
  }
  return replaceEvents(
    connection,
    events.map((e) => ({ ...e, all_day: false, notes: null, source: "apple" as const, event_type: /\b(lecture|tutorial|lab|seminar|class)\b/i.test(e.title) ? "class" : "personal" })),
  );
}

export async function removeConnection(id: string) {
  await entities.CalendarEvent.deleteMany({ connection_id: id });
  await entities.CalendarConnection.delete(id);
}

/** Scheduled study blocks and upcoming deadlines, ready for Apple / Google Calendar. */
export async function planExportItems(days = 14): Promise<ExportItem[]> {
  const until = new Date(Date.now() + days * 864e5);
  const tasks = await entities.AcademicTask.filter({ status: { $ne: "done" } }, { limit: 300 });
  const items: ExportItem[] = [];
  for (const task of tasks) {
    if (task.scheduled_start && task.scheduled_end && new Date(task.scheduled_start) <= until) {
      items.push({ uid: `block-${task.id}`, title: `Study: ${task.title}`, start: new Date(task.scheduled_start), end: new Date(task.scheduled_end), description: task.course_name ?? task.course ?? undefined });
    }
    if (task.deadline && new Date(task.deadline) <= until && new Date(task.deadline) > new Date()) {
      const due = new Date(task.deadline);
      items.push({ uid: `due-${task.id}`, title: `Due: ${task.title}`, start: new Date(due.getTime() - 15 * 6e4), end: due, description: task.course ?? undefined });
    }
  }
  return items.sort((a, b) => a.start.getTime() - b.start.getTime());
}
