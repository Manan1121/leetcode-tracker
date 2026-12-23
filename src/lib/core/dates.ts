/**
 * Scheduling works in whole local days, written as "yyyy-MM-dd" keys.
 * A key is stored in the database as noon UTC of that date, so reading it back
 * never depends on the server's or the browser's time zone.
 */
export type DayKey = string;

const DAY_MS = 86_400_000;

export function dayKey(date: Date, timeZone: string): DayKey {
  // en-CA formats as yyyy-MM-dd
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export const keyToDate = (key: DayKey) => new Date(`${key}T12:00:00.000Z`);
export const dateToKey = (stored: Date | string): DayKey => new Date(stored).toISOString().slice(0, 10);

export const addDays = (key: DayKey, days: number): DayKey => dateToKey(new Date(keyToDate(key).getTime() + days * DAY_MS));

/** Days from `from` to `to`; negative when `to` is earlier. */
export const diffDays = (from: DayKey, to: DayKey) =>
  Math.round((keyToDate(to).getTime() - keyToDate(from).getTime()) / DAY_MS);

/** 0 = Sunday */
export const weekday = (key: DayKey) => keyToDate(key).getUTCDay();

export function hourIn(date: Date, timeZone: string): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(date));
}

export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function formatDay(key: DayKey, options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) {
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(keyToDate(key));
}

/** Overdue reviews are simply due: how long ago only matters to the schedule. */
export const dueText = (due: DayKey, today: DayKey) => (due <= today ? "Due now" : `Due ${relativeDay(due, today)}`);

export function relativeDay(key: DayKey, today: DayKey): string {
  const days = diffDays(today, key);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  if (days < 0) return `${-days} days ago`;
  if (days < 14) return `in ${days} days`;
  return `on ${formatDay(key)}`;
}
