import { cache } from "react";
import type { User } from "@prisma/client";
import { addDays, dateToKey, dayKey, diffDays, type DayKey } from "@/lib/core/dates";
import { recallOn, replay, type Grade } from "@/lib/core/memory";
import { isSecure, patternName, patternOf, type PatternId } from "@/lib/core/patterns";
import { prisma } from "./db";
import { ensureMemory, submissionMemoryData, toEvents, type EventKind } from "./memory";
import { loadTracked, toTracked } from "./today";

export interface LibraryRow {
  submissionId: string;
  slug: string;
  number: number;
  title: string;
  difficulty: number;
  pattern: PatternId | null;
  /** 0-1, today */
  recall: number;
  secure: boolean;
  dueDay: DayKey;
  /** Milliseconds, for sorting by most recently solved */
  solvedAt: number;
}

export async function getLibrary(user: User): Promise<{ today: DayKey; rows: LibraryRow[] }> {
  const today = dayKey(new Date(), user.timezone);
  const rows = (await loadTracked(user)).map((s): LibraryRow => {
    const tracked = toTracked(s, user.timezone);
    return {
      submissionId: s.id,
      slug: tracked.slug,
      number: s.problem.id,
      title: s.problem.title,
      difficulty: s.problem.difficulty,
      pattern: tracked.pattern,
      recall: recallOn(tracked, today),
      secure: isSecure(tracked, today),
      dueDay: s.nextReviewDate ? dateToKey(s.nextReviewDate) : today,
      solvedAt: s.solvedAt.getTime(),
    };
  });
  return { today, rows };
}

export interface HistoryEvent {
  id: string;
  day: DayKey;
  kind: EventKind;
  grade: Grade;
  minutes: number | null;
  mistakes: string[];
  notes: string | null;
  confirmed: boolean;
  /** From the browser extension; null when it didn't see the solve */
  failedAttempts: number | null;
  code: string | null;
}

/** Predicted recall over time. Positions are days since `start`. */
export interface Curve {
  start: DayKey;
  end: DayKey;
  length: number;
  today: number;
  /** One run of [day, recall] points from each day with a review to the next */
  segments: [number, number][][];
  target: number;
}

export interface LibraryProblem {
  submissionId: string;
  slug: string;
  number: number;
  title: string;
  difficulty: number;
  pattern: { id: PatternId; name: string } | null;
  notes: string | null;
  solution: string | null;
  language: string;
  today: DayKey;
  dueDay: DayKey;
  recall: number;
  curve: Curve | null;
  /** Newest first */
  history: HistoryEvent[];
}

function buildCurve(reviews: { reviewedAt: Date; grade: number; kind: string }[], user: User, today: DayKey, dueDay: DayKey): Curve | null {
  const events = toEvents(reviews, user.timezone);
  if (events.length === 0) return null;
  const start = events[0].day;
  const end = addDays(dueDay > today ? dueDay : today, 14);
  const length = Math.max(1, diffDays(start, end));
  const step = Math.max(1, Math.floor(length / 240));
  const now = diffDays(start, today);

  const segments: Curve["segments"] = [];
  events.forEach((event, i) => {
    const next = events[i + 1]?.day;
    // Only the last review of a day shapes the curve that follows it.
    if (next === event.day) return;
    const memory = replay(events.slice(0, i + 1), user.desiredRetention)!;
    const from = diffDays(start, event.day);
    const to = next ? diffDays(start, next) : length;
    const offsets = new Set([from, to]);
    for (let d = from + step; d < to; d += step) offsets.add(d);
    if (now > from && now < to) offsets.add(now);
    segments.push([...offsets].sort((a, b) => a - b).map((d) => [d, recallOn(memory, addDays(start, d))]));
  });

  return { start, end, length, today: now, segments, target: user.desiredRetention };
}

/** One problem in the person's library, or null if they don't track it. */
export const getLibraryProblem = cache(async (user: User, slug: string): Promise<LibraryProblem | null> => {
  await ensureMemory(user);
  const s = await prisma.submission.findFirst({
    where: { userId: user.id, problem: { titleSlug: slug } },
    include: { problem: true, reviews: { orderBy: { reviewedAt: "asc" } } },
  });
  if (!s) return null;
  const computed = submissionMemoryData(s.reviews, user);
  if (computed) Object.assign(s, computed.data);

  const today = dayKey(new Date(), user.timezone);
  const dueDay = s.nextReviewDate ? dateToKey(s.nextReviewDate) : today;
  const pattern = patternOf(s.problem.titleSlug, s.problem.topics);

  return {
    submissionId: s.id,
    slug: s.problem.titleSlug,
    number: s.problem.id,
    title: s.problem.title,
    difficulty: s.problem.difficulty,
    pattern: pattern && { id: pattern, name: patternName(pattern) },
    notes: s.notes,
    solution: s.solution,
    language: s.language,
    today,
    dueDay,
    recall: recallOn(toTracked(s, user.timezone), today),
    curve: buildCurve(s.reviews, user, today, dueDay),
    history: [...s.reviews].reverse().map((r) => ({
      id: r.id,
      day: dayKey(r.reviewedAt, user.timezone),
      kind: r.kind as EventKind,
      grade: r.grade as Grade,
      minutes: r.timeSpent,
      mistakes: r.mistakes,
      notes: r.notes,
      confirmed: r.confirmed,
      failedAttempts: r.failedAttempts,
      // The latest version is already shown in full above the history.
      code: r.code === s.solution ? null : r.code,
    })),
  };
});
