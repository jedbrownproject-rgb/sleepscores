// Timezone helpers with no dependencies (Intl only).
// "Dates" are plain YYYY-MM-DD strings; "instants" are JS Date (UTC).

export const LOCK_TZ = "Australia/Sydney";
export const BACKFILL_DAYS = 2; // you can submit for today, yesterday or the day before (48h)

/** The calendar date (YYYY-MM-DD) of an instant in a given IANA timezone. */
export function dateInTz(instant: Date, tz: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Offset (ms) of tz from UTC at a given instant. */
function tzOffsetMs(instant: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const n = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** The UTC instant of a wall-clock time (date + hour) in tz. */
export function zonedTime(date: string, hour: number, tz: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, hour);
  // Two passes handle DST transitions.
  let t = guess - tzOffsetMs(new Date(guess), tz);
  t = guess - tzOffsetMs(new Date(t), tz);
  return new Date(t);
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  const ta = Date.parse(a + "T00:00:00Z");
  const tb = Date.parse(b + "T00:00:00Z");
  return Math.round((tb - ta) / 86_400_000);
}

/** Monday (YYYY-MM-DD) of the Mon–Sun week containing date. */
export function weekStart(date: string): string {
  const dow = new Date(date + "T00:00:00Z").getUTCDay(); // 0 = Sun
  return addDays(date, -((dow + 6) % 7));
}

/** A week locks the following Monday at 12:00 Sydney time. */
export function weekLockAt(weekStartDate: string): Date {
  return zonedTime(addDays(weekStartDate, 7), 12, LOCK_TZ);
}

export function isWeekLocked(weekStartDate: string, now: Date = new Date()): boolean {
  return now.getTime() >= weekLockAt(weekStartDate).getTime();
}

export type DateCheck = { ok: true } | { ok: false; reason: string };

/** Can a user in tz submit a score for wakeDate right now? */
export function checkWakeDate(wakeDate: string, tz: string, now: Date = new Date()): DateCheck {
  const today = dateInTz(now, tz);
  const age = daysBetween(wakeDate, today);
  if (age < 0) return { ok: false, reason: "That date is in the future." };
  if (age > BACKFILL_DAYS) return { ok: false, reason: "Scores can only be submitted up to 48 hours late." };
  if (isWeekLocked(weekStart(wakeDate), now))
    return { ok: false, reason: "That week's results are locked (Monday 12:00 Sydney time)." };
  return { ok: true };
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
