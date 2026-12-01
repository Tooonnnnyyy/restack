import { describe, expect, it } from "vitest";
import { buildIcs, parseIcs } from "./ics";

const ICS = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:chm1321
DTSTART:20261130T140000Z
DTEND:20261130T153000Z
RRULE:FREQ=WEEKLY;COUNT=4
SUMMARY:CHM 1321 Lecture
LOCATION:STEM Complex
END:VEVENT
BEGIN:VEVENT
UID:dinner
DTSTART:20261201T230000Z
DTEND:20261202T000000Z
SUMMARY:Dinner
END:VEVENT
END:VCALENDAR`;

describe("ics", () => {
  it("expands recurring classes inside the window", () => {
    const rows = parseIcs(ICS, { from: new Date("2026-11-29T00:00:00Z"), to: new Date("2026-12-20T00:00:00Z") });
    const lectures = rows.filter((r) => r.title.startsWith("CHM"));
    expect(lectures).toHaveLength(3);
    expect(lectures[0].event_type).toBe("class");
    expect(rows.find((r) => r.title === "Dinner")?.event_type).toBe("personal");
    expect(new Set(rows.map((r) => r.external_id)).size).toBe(rows.length);
  });
  it("round-trips an export", () => {
    const text = buildIcs([{ uid: "a", title: "Study: Lab, part 1", start: new Date("2026-12-01T15:00:00Z"), end: new Date("2026-12-01T16:00:00Z") }]);
    const rows = parseIcs(text, { from: new Date("2026-11-30T00:00:00Z"), to: new Date("2026-12-02T00:00:00Z") });
    expect(rows[0].title).toBe("Study: Lab, part 1");
    expect(text).toContain("TRIGGER:-PT10M");
  });
});
