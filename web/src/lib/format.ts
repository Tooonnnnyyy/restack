/**
 * [INPUT]: none (Intl via Date#toLocale*)
 * [OUTPUT]: provides formatTime, formatLongDate, formatShortDate, formatHour, formatMinutes, deadlineLabel, greeting
 * [POS]: display formatting of web/src/lib, ported 1:1 from the PULSE chunk format-B776AdAU.js
 *        (minified exports: a=greeting i=formatTime n=formatLongDate o=formatHour r=formatShortDate s=formatMinutes t=deadlineLabel)
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
type DateInput = string | number | Date;

/** "3:40 PM" */
export const formatTime = (value: DateInput) =>
  new Date(value).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** "Monday, November 30" */
export const formatLongDate = (value: DateInput = new Date()) =>
  new Date(value).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

/** "Nov 30" */
export const formatShortDate = (value: DateInput) =>
  new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** 13 -> "1pm" */
export const formatHour = (hour: number) => {
  const h = Math.floor(hour) % 24;
  const suffix = h < 12 ? "am" : "pm";
  return `${h % 12 || 12}${suffix}`;
};

/** 95 -> "1h 35m" */
export const formatMinutes = (minutes: number) => {
  const total = Math.max(0, Math.round(minutes));
  if (total < 60) return `${total}m`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
};

/** "Overdue" | "Due today" | "Due tomorrow" | "Due in N days" | "No deadline" */
export const deadlineLabel = (deadline: DateInput | null | undefined, now: Date = new Date()) => {
  if (!deadline) return "No deadline";
  const hours = (new Date(deadline).getTime() - now.getTime()) / 36e5;
  if (hours < 0) return "Overdue";
  if (hours < 24) return "Due today";
  if (hours < 48) return "Due tomorrow";
  return `Due in ${Math.round(hours / 24)} days`;
};

export const greeting = (now: Date = new Date()) => {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};
