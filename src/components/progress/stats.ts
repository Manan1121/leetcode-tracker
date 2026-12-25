import { addDays, weekday, type DayKey } from "@/lib/core/dates";

export interface HeatDay {
  day: DayKey;
  count: number;
}

/** Sunday-to-Saturday columns, oldest first. Days after today are null. */
export function heatmapWeeks(days: DayKey[], today: DayKey, weeks = 26): (HeatDay | null)[][] {
  const counts = new Map<DayKey, number>();
  for (const day of days) counts.set(day, (counts.get(day) ?? 0) + 1);
  const start = addDays(today, -weekday(today) - (weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(start, w * 7 + d);
      return day > today ? null : { day, count: counts.get(day) ?? 0 };
    })
  );
}

/** 0 (nothing) to 4 (five or more) */
export const heatLevel = (count: number) => (count <= 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 3 : 4);

export interface ReviewEvent {
  day: DayKey;
  kind: string;
  grade: number;
  confirmed: boolean;
}

export interface AccuracyWeek {
  start: DayKey;
  total: number;
  passed: number;
  /** 0-1, or null for a week without reviews */
  rate: number | null;
}

export const MIN_REVIEWS = 10;

/** Share of rated recalls and re-solves graded Hard or better, per calendar week. */
export function weeklyAccuracy(events: ReviewEvent[], today: DayKey, weeks = 12): AccuracyWeek[] {
  const start = addDays(today, -weekday(today) - (weeks - 1) * 7);
  const counted = events.filter((e) => e.confirmed && (e.kind === "recall" || e.kind === "resolve"));
  return Array.from({ length: weeks }, (_, i) => {
    const from = addDays(start, i * 7);
    const to = addDays(from, 7);
    const mine = counted.filter((e) => e.day >= from && e.day < to && e.day <= today);
    const passed = mine.filter((e) => e.grade >= 2).length;
    return { start: from, total: mine.length, passed, rate: mine.length ? passed / mine.length : null };
  });
}

/** Mistake tags over the last `days` days including today, most frequent first. */
export function mistakeCounts(events: { day: DayKey; mistakes: string[] }[], today: DayKey, days = 60) {
  const since = addDays(today, -(days - 1));
  const counts = new Map<string, number>();
  for (const event of events) {
    if (event.day < since || event.day > today) continue;
    for (const id of event.mistakes) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
}
