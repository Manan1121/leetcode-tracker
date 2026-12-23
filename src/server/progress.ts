import type { User } from "@prisma/client";
import { addDays, dateToKey, dayKey } from "@/lib/core/dates";
import { readiness } from "@/lib/core/patterns";
import { mockSchema } from "@/lib/validations/practice";
import { heatmapWeeks, mistakeCounts, weeklyAccuracy } from "@/components/progress/stats";
import { prisma } from "./db";
import { loadTracked, streak, toTracked } from "./today";

const UPCOMING_DAYS = 14;

export async function getMocks(user: User) {
  const rows = await prisma.mockSession.findMany({ where: { userId: user.id }, orderBy: { startedAt: "desc" }, take: 20 });
  return rows.map((mock) => {
    // Stored as JSON, so check the shape before showing it.
    const results = mockSchema.shape.results.safeParse(mock.results);
    return { id: mock.id, day: dayKey(mock.startedAt, user.timezone), minutes: mock.minutes, results: results.success ? results.data : [] };
  });
}

export async function getProgress(user: User) {
  const today = dayKey(new Date(), user.timezone);
  const [rows, mocks] = await Promise.all([
    loadTracked(user),
    getMocks(user),
  ]);
  const interviewDate = user.interviewDate && user.interviewDate >= today ? user.interviewDate : null;
  const events = rows.flatMap((s) =>
    s.reviews.map((r) => ({ day: dayKey(r.reviewedAt, user.timezone), kind: r.kind, grade: r.grade, confirmed: r.confirmed, mistakes: r.mistakes }))
  );
  const days = events.map((e) => e.day);
  const dueByDay = new Map<string, number>();
  let dueTodayOrEarlier = 0;
  for (const s of rows) {
    if (!s.nextReviewDate) continue;
    const key = dateToKey(s.nextReviewDate);
    if (key <= today) dueTodayOrEarlier++;
    else dueByDay.set(key, (dueByDay.get(key) ?? 0) + 1);
  }

  return {
    today,
    interviewDate,
    tracked: rows.length,
    retention: user.desiredRetention,
    patterns: readiness(rows.map((s) => toTracked(s, user.timezone)), interviewDate ?? today),
    // Today's bar includes anything overdue.
    upcoming: Array.from({ length: UPCOMING_DAYS }, (_, i) => {
      const day = addDays(today, i);
      return { day, count: i === 0 ? dueTodayOrEarlier : (dueByDay.get(day) ?? 0) };
    }),
    weeks: heatmapWeeks(days, today),
    streak: streak(new Set(days), today),
    accuracy: weeklyAccuracy(events, today),
    mistakes: mistakeCounts(events, today),
    mocks,
  };
}

export type PastMock = Awaited<ReturnType<typeof getMocks>>[number];
export type ProgressData = Awaited<ReturnType<typeof getProgress>>;
