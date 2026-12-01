/**
 * [INPUT]: depends on ical.js (RFC 5545 parsing and recurrence expansion) and the CalendarEvent type
 * [OUTPUT]: provides parseIcs(text, { from, to }) -> CalendarEvent rows, buildIcs(items) -> .ics text, downloadIcs()
 * [POS]: Apple Calendar / iCloud / Outlook / any-calendar bridge of web/src/features/calendar. Import reads an .ics file
 *        (recurring classes expanded into real occurrences); export turns PULSE study blocks into an .ics that iPhone,
 *        Mac and Google Calendar open with one tap.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import ICAL from "ical.js";
import type { CalendarEvent } from "@/data/types";

export type ImportedEvent = Pick<CalendarEvent, "title" | "start_time" | "end_time" | "all_day" | "location" | "notes" | "event_type" | "external_id"> & {
  source: "ics";
};

const CLASS_WORDS = /\b(lecture|lec|tutorial|tut|lab|laboratory|seminar|dgd|class|course)\b/i;
const guessType = (title: string) => (CLASS_WORDS.test(title) ? "class" : "personal");

export function parseIcs(text: string, { from, to }: { from: Date; to: Date }): ImportedEvent[] {
  const root = new ICAL.Component(ICAL.parse(text));
  const rows: ImportedEvent[] = [];
  const push = (event: ICAL.Event, start: ICAL.Time, end: ICAL.Time, recurrenceKey: string) => {
    const s = start.toJSDate();
    const e = end.toJSDate();
    if (e < from || s > to) return;
    const title = event.summary || "Busy";
    rows.push({
      title,
      start_time: s.toISOString(),
      end_time: (e > s ? e : new Date(s.getTime() + 30 * 6e4)).toISOString(),
      all_day: start.isDate,
      location: event.location || null,
      notes: event.description ? String(event.description).slice(0, 500) : null,
      event_type: guessType(title),
      external_id: `${event.uid}#${recurrenceKey}`,
      source: "ics",
    });
  };
  for (const component of root.getAllSubcomponents("vevent")) {
    const event = new ICAL.Event(component);
    if (event.isRecurring()) {
      const iterator = event.iterator();
      let guard = 0;
      for (let next = iterator.next(); next && guard < 2000; next = iterator.next(), guard += 1) {
        if (next.toJSDate() > to) break;
        const details = event.getOccurrenceDetails(next);
        push(event, details.startDate, details.endDate, next.toString());
      }
    } else if (event.startDate) {
      push(event, event.startDate, event.endDate ?? event.startDate, "0");
    }
  }
  return rows;
}

export interface ExportItem {
  uid: string;
  title: string;
  start: Date;
  end: Date;
  description?: string;
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const escapeText = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");

export function buildIcs(items: ExportItem[], calendarName = "PULSE study plan") {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PULSE//Study Plan//EN", "CALSCALE:GREGORIAN", `X-WR-CALNAME:${escapeText(calendarName)}`];
  for (const item of items) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${item.uid}@pulse.study`,
      `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(item.start)}`,
      `DTEND:${stamp(item.end)}`,
      `SUMMARY:${escapeText(item.title)}`,
      ...(item.description ? [`DESCRIPTION:${escapeText(item.description)}`] : []),
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeText(item.title)}`,
      "TRIGGER:-PT10M",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

/** Saves an .ics file; on iPhone and Mac the system offers "Add to Calendar". */
export function downloadIcs(text: string, filename = "pulse-plan.ics") {
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
