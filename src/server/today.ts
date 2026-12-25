import type { Problem, Review, Submission, User } from "@prisma/client";
import { dateToKey, dayKey, diffDays, addDays, type DayKey } from "@/lib/core/dates";
import { previewIntervals, SOLVE_MINUTES, suggestForSolve, type Grade } from "@/lib/core/memory";
import { patternName, patternOf, pickFromList, pickNew, readiness, type PatternReadiness, type TrackedProblem } from "@/lib/core/patterns";
import { buildPlan, phaseFor, RECALL_MINUTES, type Phase } from "@/lib/core/plan";
import { prisma } from "./db";
import { getFocusList } from "./lists";
import { ensureMemory, submissionMemoryData, toEvents } from "./memory";

const NEW_PICKS = 8;

export type TrackedReview = Pick<Review, "id" | "reviewedAt" | "kind" | "grade" | "timeSpent" | "confirmed" | "mistakes" | "failedAttempts">;
export type TrackedSubmission = Pick<Submission, "id" | "stability" | "lastReviewedAt" | "solvedAt" | "nextReviewDate"> & {
  problem: Problem;
  reviews: TrackedReview[];
};

export async function loadTracked(user: User): Promise<TrackedSubmission[]> {
  await ensureMemory(user);
  // Omit solution, notes, review code and undo snapshots so routine reads stay light.
  const rows = await prisma.submission.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      stability: true,
      lastReviewedAt: true,
      solvedAt: true,
      nextReviewDate: true,
      problem: true,
      reviews: {
        select: { id: true, reviewedAt: true, kind: true, grade: true, timeSpent: true, confirmed: true, mistakes: true, failedAttempts: true },
        orderBy: { reviewedAt: "asc" },
      },
    },
  });
  return rows.map((s) => {
    const computed = s.reviews.some((r) => r.kind === "recall") ? submissionMemoryData(s.reviews, user) : null;
    return { ...s, ...(computed?.data ?? {}), reviews: s.reviews.filter((r) => r.kind !== "recall") };
  });
}

export const toTracked = (s: Pick<TrackedSubmission, "problem" | "stability" | "lastReviewedAt" | "solvedAt">, timezone: string): TrackedProblem => ({
  slug: s.problem.titleSlug,
  pattern: patternOf(s.problem.titleSlug, s.problem.topics),
  stability: s.stability ?? 1,
  lastDay: dayKey(s.lastReviewedAt ?? s.solvedAt, timezone),
});

/** Minutes a review took, or a fair guess when it wasn't timed. */
export const minutesOf = (review: Pick<Review, "timeSpent" | "kind">, difficulty: number) =>
  review.timeSpent ?? (review.kind === "recall" ? RECALL_MINUTES : SOLVE_MINUTES[difficulty] ?? 22);

/** Consecutive active days, still alive if today hasn't been started yet. */
export function streak(days: ReadonlySet<DayKey>, today: DayKey): number {
  let day = days.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (days.has(day)) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}

export interface TodayItem {
  key: string;
  kind: "recall" | "resolve" | "new";
  submissionId: string | null;
  number: number;
  title: string;
  slug: string;
  difficulty: number;
  pattern: string | null;
  minutes: number;
  why: string;
}

export interface TodayData {
  today: DayKey;
  phase: Phase;
  interviewDate: DayKey | null;
  daysLeft: number | null;
  dailyMinutes: number;
  spentMinutes: number;
  focusList: { id: string; name: string; total: number; remaining: number } | null;
  items: TodayItem[];
  deferred: number;
  done: { id: string; title: string; slug: string; kind: string; grade: number }[];
  toRate: {
    reviewId: string;
    title: string;
    slug: string;
    number: number;
    difficulty: number;
    day: DayKey;
    minutes: number | null;
    failedAttempts: number | null;
    suggested: Grade | null;
    intervals: Record<Grade, number>;
  }[];
  streak: number;
  patterns: PatternReadiness[];
  tracked: number;
  /** Reviews falling due each day from tomorrow: two weeks, or up to the interview if later */
  upcoming: { day: DayKey; count: number }[];
}

/** @param extraMinutes added to today's budget when someone chooses to keep going */
export async function getToday(user: User, extraMinutes = 0): Promise<TodayData> {
  const today = dayKey(new Date(), user.timezone);
  const [allRows, focus] = await Promise.all([loadTracked(user), getFocusList(user.id)]);
  // Filter before planning so due reviews, early taper reviews, and extra time
  // all obey the same list boundary. An empty active list stays empty.
  const allowed = focus ? new Set(focus.problems.map((p) => p.slug)) : null;
  const rows = allowed ? allRows.filter((s) => allowed.has(s.problem.titleSlug)) : allRows;
  const tracked = rows.map((s) => toTracked(s, user.timezone));
  const phase = phaseFor(today, user.interviewDate);
  const daysLeft = user.interviewDate && user.interviewDate >= today ? diffDays(today, user.interviewDate) : null;

  const events = rows.flatMap((s) => s.reviews.map((review) => ({ review, s, day: dayKey(review.reviewedAt, user.timezone) })));
  const doneToday = events.filter((e) => e.day === today);
  const spent = (list: typeof events) => list.reduce((sum, e) => sum + minutesOf(e.review, e.s.problem.difficulty), 0);
  const spentMinutes = spent(doneToday);

  const byId = new Map(rows.map((s) => [s.id, s]));
  const newPicks = focus
    ? pickFromList(focus, tracked, today, NEW_PICKS)
    : pickNew(tracked, today, NEW_PICKS);
  const solved = new Set(tracked.map((p) => p.slug));
  const plan = buildPlan({
    today,
    phase,
    dailyMinutes: user.dailyMinutes + extraMinutes,
    spentMinutes,
    spentOnNew: spent(doneToday.filter((e) => e.review.kind === "solve")),
    newPicks,
    reviews: rows.map((s) => ({
      id: s.id,
      difficulty: s.problem.difficulty,
      stability: s.stability ?? 1,
      lastDay: dayKey(s.lastReviewedAt ?? s.solvedAt, user.timezone),
      dueDay: s.nextReviewDate ? dateToKey(s.nextReviewDate) : today,
      lastGrade: s.reviews[s.reviews.length - 1]?.grade ?? 3,
      lastCodedDay: dayKey(s.solvedAt, user.timezone),
    })),
  });

  const items = plan.items.map((item): TodayItem => {
    if (item.type === "new") {
      const { problem, why } = newPicks.find((p) => p.problem.slug === item.slug)!;
      return { key: `new:${item.slug}`, kind: "new", submissionId: null, number: problem.id, title: problem.title, slug: problem.slug, difficulty: problem.difficulty, pattern: problem.pattern && patternName(problem.pattern), minutes: item.minutes, why };
    }
    const s = byId.get(item.id)!;
    const pattern = patternOf(s.problem.titleSlug, s.problem.topics);
    const percent = `${Math.round(item.recall * 100)}% likely to remember`;
    return {
      key: `review:${s.id}`,
      kind: item.kind,
      submissionId: s.id,
      number: s.problem.id,
      title: s.problem.title,
      slug: s.problem.titleSlug,
      difficulty: s.problem.difficulty,
      pattern: pattern && patternName(pattern),
      minutes: item.minutes,
      why: item.due ? percent : `Early look before your interview, ${percent}`,
    };
  });

  const dueByDay = new Map<DayKey, number>();
  for (const s of rows) {
    if (!s.nextReviewDate) continue;
    const key = dateToKey(s.nextReviewDate);
    dueByDay.set(key, (dueByDay.get(key) ?? 0) + 1);
  }

  return {
    today,
    phase,
    interviewDate: daysLeft === null ? null : user.interviewDate,
    daysLeft,
    dailyMinutes: user.dailyMinutes,
    spentMinutes,
    focusList: focus ? {
      id: focus.id,
      name: focus.name,
      total: focus.problems.length,
      remaining: focus.problems.filter((p) => !solved.has(p.slug)).length,
    } : null,
    items,
    deferred: plan.deferred,
    done: doneToday
      .sort((a, b) => a.review.reviewedAt.getTime() - b.review.reviewedAt.getTime())
      .map(({ review, s }) => ({ id: review.id, title: s.problem.title, slug: s.problem.titleSlug, kind: review.kind, grade: review.grade })),
    toRate: events
      .filter((e) => !e.review.confirmed)
      .sort((a, b) => b.review.reviewedAt.getTime() - a.review.reviewedAt.getTime())
      .map(({ review, s, day }) => {
        const others = s.reviews.filter((r) => r.id !== review.id);
        return {
          reviewId: review.id,
          title: s.problem.title,
          slug: s.problem.titleSlug,
          number: s.problem.id,
          difficulty: s.problem.difficulty,
          day,
          minutes: review.timeSpent,
          failedAttempts: review.failedAttempts,
          suggested: suggestForSolve(review.timeSpent, s.problem.difficulty, review.failedAttempts ?? 0),
          intervals: previewIntervals(toEvents(others, user.timezone), day, user.desiredRetention),
        };
      }),
    streak: streak(new Set(allRows.flatMap((s) => s.reviews.map((r) => dayKey(r.reviewedAt, user.timezone)))), today),
    patterns: readiness(tracked, user.interviewDate && daysLeft !== null ? user.interviewDate : today),
    tracked: allRows.length,
    upcoming: Array.from({ length: Math.max(14, Math.min(daysLeft ?? 0, 180)) }, (_, i) => {
      const day = addDays(today, i + 1);
      return { day, count: dueByDay.get(day) ?? 0 };
    }),
  };
}

export interface SessionCard {
  submissionId: string;
  number: number;
  title: string;
  slug: string;
  difficulty: number;
  pattern: string | null;
  kind: "recall" | "resolve";
  notes: string | null;
  solution: string | null;
  language: string;
  pastMistakes: string[];
  intervals: Record<1 | 2 | 3 | 4, number>;
}
