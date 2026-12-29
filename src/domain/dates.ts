import { UNIVERSITY } from "./university";

/**
 * Event dates and times are campus wall-clock values ("2027-01-14", "18:00"),
 * because that is what a marketer types and what a student reads. They only
 * become an instant when we need to compare them with the current time.
 */

const DAY_MS = 86_400_000;

/** The campus wall clock at an instant, as "2027-01-14T18:00:00". */
function campusWallClock(instant: number): string {
  // The Swedish locale formats dates as ISO 8601, which keeps this to one line.
  return new Date(instant).toLocaleString("sv-SE", { timeZone: UNIVERSITY.timeZone }).replace(" ", "T");
}

/** Converts campus wall-clock time to an instant, whatever the server's own time zone. */
export function campusInstant(date: string, time: string): Date {
  const asIfUtc = Date.parse(`${date}T${time}:00Z`);
  let instant = asIfUtc;
  // The second pass corrects dates that fall next to a daylight-saving change.
  for (let pass = 0; pass < 2; pass++) {
    const offset = Date.parse(`${campusWallClock(instant)}Z`) - instant;
    instant = asIfUtc - offset;
  }
  return new Date(instant);
}

/** Today's date on campus, as "2027-01-14". */
export function campusToday(now: Date): string {
  return campusWallClock(now.getTime()).slice(0, 10);
}

export function daysUntil(date: string, now: Date): number {
  return Math.round((Date.parse(date) - Date.parse(campusToday(now))) / DAY_MS);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}

function formatCalendarDate(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
}

/** "Jan 14" */
export const formatDay = (date: string) => formatCalendarDate(date, { month: "short", day: "numeric" });

/** "Thu, Jan 14, 2027" */
export const formatFullDate = (date: string) =>
  formatCalendarDate(date, { weekday: "short", month: "short", day: "numeric", year: "numeric" });

/** "6 PM ET" or "6:30 PM ET" */
export function formatTime(time: string): string {
  const [hour = 0, minute = 0] = time.split(":").map(Number);
  const minutes = minute === 0 ? "" : `:${String(minute).padStart(2, "0")}`;
  return `${hour % 12 || 12}${minutes} ${hour < 12 ? "AM" : "PM"} ${UNIVERSITY.timeZoneLabel}`;
}

/** "Thu, Jan 14 at 6 PM ET", the form used in copy. */
export function formatMoment(event: { date: string; time: string }): string {
  const day = formatCalendarDate(event.date, { weekday: "short", month: "short", day: "numeric" });
  return `${day} at ${formatTime(event.time)}`;
}

/** A log timestamp in campus time: "Dec 29, 2026, 3:05 PM ET". */
export function formatTimestamp(iso: string): string {
  const text = new Date(iso).toLocaleString("en-US", {
    timeZone: UNIVERSITY.timeZone,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return `${text} ${UNIVERSITY.timeZoneLabel}`;
}
