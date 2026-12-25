import { Prisma, type Review, type User } from "@prisma/client";
import { addDays, dayKey, keyToDate } from "@/lib/core/dates";
import { replay, type Grade, type MemoryEvent } from "@/lib/core/memory";
import { ApiError } from "./api";
import { prisma } from "./db";
import { ensureProblems } from "./leetcode";

export type EventKind = "solve" | "resolve" | "recall" | "mock";
export type Tx = Prisma.TransactionClient;
type Scheduling = Pick<User, "id" | "timezone" | "desiredRetention">;

export const toEvents = (reviews: Pick<Review, "reviewedAt" | "grade" | "kind">[], timezone: string): MemoryEvent[] =>
  [...reviews].filter((r) => r.kind !== "recall")
    .sort((a, b) => a.reviewedAt.getTime() - b.reviewedAt.getTime())
    .map((r) => ({ day: dayKey(r.reviewedAt, timezone), grade: r.grade as Grade }));

const RECOMPUTE_BATCH = 100;

export function submissionMemoryData(
  reviews: Pick<Review, "reviewedAt" | "grade" | "kind">[],
  user: Pick<User, "timezone" | "desiredRetention">
) {
  const ordered = [...reviews].filter((r) => r.kind !== "recall").sort((a, b) => a.reviewedAt.getTime() - b.reviewedAt.getTime());
  const memory = replay(toEvents(ordered, user.timezone), user.desiredRetention);
  if (!memory) return null;
  const coded = ordered.filter((r) => r.kind !== "recall");
  return {
    memory,
    data: {
      stability: memory.stability,
      memoryDifficulty: memory.difficulty,
      lapses: memory.lapses,
      interval: memory.interval,
      nextReviewDate: keyToDate(memory.dueDay),
      lastReviewedAt: ordered[ordered.length - 1].reviewedAt,
      reviewCount: ordered.length - 1,
      ...(coded.length > 0 ? { solvedAt: coded[coded.length - 1].reviewedAt } : {}),
    },
  };
}

/** Rebuild a problem's memory from its full history. The only place memory state is written. */
export async function recompute(tx: Tx, submissionId: string, user: Scheduling) {
  const reviews = await tx.review.findMany({
    where: { submissionId },
    select: { reviewedAt: true, grade: true, kind: true },
    orderBy: { reviewedAt: "asc" },
  });
  const computed = submissionMemoryData(reviews, user);
  if (!computed) return null;
  await tx.submission.update({ where: { id: submissionId }, data: computed.data });
  return computed.memory;
}

/** Legacy ratings were 1 (forgot) to 5 (perfect). */
const LEGACY_GRADE: Record<number, Grade> = { 1: 1, 2: 2, 3: 3, 4: 3, 5: 4 };

/** Moves problems tracked by the old scheduler onto the new one. Cheap once done. */
export async function ensureMemory(user: Scheduling) {
  const stale = await prisma.submission.findMany({
    where: { userId: user.id, stability: null },
    include: { reviews: true },
  });
  for (const submission of stale) {
    await prisma.$transaction(async (tx) => {
      // Claim the row so two pages loading at once can't both convert it.
      const claim = await tx.submission.updateMany({ where: { id: submission.id, stability: null }, data: { stability: 0 } });
      if (claim.count === 0) return;
      for (const review of submission.reviews) {
        if (review.difficulty !== null) {
          await tx.review.update({ where: { id: review.id }, data: { grade: LEGACY_GRADE[review.difficulty] ?? 3 } });
        }
      }
      if (!submission.reviews.some((r) => r.kind === "solve")) {
        const firstSeen = [submission.createdAt, submission.solvedAt, ...submission.reviews.map((r) => r.reviewedAt)];
        await tx.review.create({
          data: {
            submissionId: submission.id,
            kind: "solve",
            grade: (submission.personalDifficulty ?? 3) >= 4 ? 2 : 3,
            timeSpent: submission.timeSpent,
            reviewedAt: new Date(Math.min(...firstSeen.map((d) => d.getTime()))),
          },
        });
      }
      await recompute(tx, submission.id, user);
    });
  }
}

/** Reschedule everything, after a change of target recall or time zone. */
export async function recomputeAll(user: Scheduling) {
  await ensureMemory(user);
  const all = await prisma.submission.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      reviews: { select: { reviewedAt: true, grade: true, kind: true }, orderBy: { reviewedAt: "asc" } },
    },
  });
  const updates = all.flatMap(({ id, reviews }) => {
    const computed = submissionMemoryData(reviews, user);
    return computed ? [{ id, data: computed.data }] : [];
  });
  for (let i = 0; i < updates.length; i += RECOMPUTE_BATCH) {
    const batch = updates.slice(i, i + RECOMPUTE_BATCH);
    await prisma.$transaction(batch.map(({ id, data }) => prisma.submission.update({ where: { id }, data })));
  }
}

export async function ownSubmission(userId: string, id: string) {
  const submission = await prisma.submission.findFirst({ where: { id, userId }, include: { problem: true } });
  if (!submission) throw new ApiError(404, "That problem isn't in your library.");
  return submission;
}

export interface EventInput {
  grade: Grade;
  kind: EventKind;
  minutes?: number | null;
  mistakes?: string[];
  notes?: string | null;
}

/** A solve just before midnight is often rated just after it. */
const SAME_SITTING_MS = 6 * 3_600_000;

/**
 * Save one event. If LeetCode sync already brought in this solve, rate that
 * one: the same work must not count twice.
 */
async function recordEvent(tx: Tx, user: Scheduling, submissionId: string, input: EventInput) {
  const data = {
    grade: input.grade,
    timeSpent: input.minutes ?? null,
    mistakes: input.mistakes ?? [],
    notes: input.notes || null,
  };
  if (input.kind !== "recall") {
    // Solves from the extension may already be rated, on LeetCode itself.
    const waiting = await tx.review.findFirst({
      where: { submissionId, kind: { not: "recall" }, OR: [{ confirmed: false }, { failedAttempts: { not: null } }] },
      orderBy: { reviewedAt: "desc" },
    });
    const now = new Date();
    if (
      waiting &&
      (dayKey(waiting.reviewedAt, user.timezone) === dayKey(now, user.timezone) || now.getTime() - waiting.reviewedAt.getTime() < SAME_SITTING_MS)
    ) {
      const kind = input.kind === "mock" ? "mock" : waiting.kind;
      return tx.review.update({ where: { id: waiting.id }, data: {
          grade: data.grade,
          // An empty form isn't a wish to erase what is already there.
          timeSpent: data.timeSpent ?? waiting.timeSpent,
          mistakes: data.mistakes.length > 0 ? data.mistakes : waiting.mistakes,
          notes: data.notes ?? waiting.notes,
          kind,
          confirmed: true,
          before: {
            grade: waiting.grade,
            timeSpent: waiting.timeSpent,
            mistakes: waiting.mistakes,
            notes: waiting.notes,
            kind: waiting.kind,
            confirmed: waiting.confirmed,
          },
        },
      });
    }
  }
  return tx.review.create({ data: { ...data, submissionId, kind: input.kind } });
}

export async function addReview(user: Scheduling, submissionId: string, input: EventInput) {
  if (input.kind === "recall") throw new ApiError(400, "Complete a coding attempt to record a review.");
  await ownSubmission(user.id, submissionId);
  await ensureMemory(user);
  return prisma.$transaction(async (tx) => {
    const review = await recordEvent(tx, user, submissionId, input);
    const memory = await recompute(tx, submissionId, user);
    return { review, memory: memory! };
  });
}

async function ownReview(userId: string, id: string) {
  const review = await prisma.review.findFirst({ where: { id, submission: { userId } } });
  if (!review) throw new ApiError(404, "That review no longer exists.");
  return review;
}

/** Change a past rating, including confirming a synced solve. */
export async function rateReview(user: Scheduling, id: string, input: { grade: Grade; minutes?: number | null; mistakes?: string[] }) {
  const review = await ownReview(user.id, id);
  return prisma.$transaction(async (tx) => {
    await tx.review.update({
      where: { id },
      data: { grade: input.grade, confirmed: true, timeSpent: input.minutes ?? undefined, mistakes: input.mistakes },
    });
    return (await recompute(tx, review.submissionId, user))!;
  });
}

/**
 * Take back a rating just given. If it was put on a solve already recorded,
 * that goes back to how it was. A solve seen on LeetCode is never removed.
 */
export async function undoReview(user: Scheduling, id: string) {
  const review = await ownReview(user.id, id);
  const { problem } = await ownSubmission(user.id, review.submissionId);
  const synced = await prisma.syncedSolve.findFirst({
    where: { userId: user.id, titleSlug: problem.titleSlug, solvedAt: review.reviewedAt },
  });
  if (review.before) {
    const before = review.before as Prisma.ReviewUpdateInput;
    return prisma.$transaction(async (tx) => {
      await tx.review.update({ where: { id }, data: { ...before, before: Prisma.DbNull } });
      await recompute(tx, review.submissionId, user);
    });
  }
  if (!synced && review.failedAttempts === null) return deleteReview(user, id);
  await prisma.$transaction(async (tx) => {
    const earlier = await tx.review.count({ where: { submissionId: review.submissionId, reviewedAt: { lt: review.reviewedAt } } });
    await tx.review.update({
      where: { id },
      data: { confirmed: false, grade: 3, kind: earlier ? "resolve" : "solve", mistakes: [], notes: null,
        // Time measured by the extension is still true.
        ...(review.failedAttempts === null ? { timeSpent: null } : {}),
      },
    });
    await recompute(tx, review.submissionId, user);
  });
}

export async function deleteReview(user: Scheduling, id: string) {
  const review = await ownReview(user.id, id);
  await prisma.$transaction(async (tx) => {
    await tx.review.delete({ where: { id } });
    // Without any event means the problem was never solved.
    if (!(await recompute(tx, review.submissionId, user))) await tx.submission.delete({ where: { id: review.submissionId } });
  });
}

export interface SolveInput extends Omit<EventInput, "kind"> {
  slug: string;
  kind?: "solve" | "mock";
  solution?: string | null;
  language?: string;
}

/** Log solving a problem yourself. Solving one again counts as a review. */
export async function logSolve(user: Scheduling, input: SolveInput) {
  await ensureMemory(user);
  const problem = (await ensureProblems([input.slug])).get(input.slug);
  if (!problem) throw new ApiError(404, "LeetCode doesn't have that problem.");
  return prisma.$transaction(async (tx) => {
    const key = { userId_problemId: { userId: user.id, problemId: problem.id } };
    const existing = await tx.submission.findUnique({ where: key });
    // Leave saved notes and code alone unless new ones were provided.
    const extras = {
      ...(input.notes ? { notes: input.notes } : {}),
      ...(input.solution ? { solution: input.solution } : {}),
      ...(input.language ? { language: input.language } : {}),
    };
    const submission = await tx.submission.upsert({
      where: key,
      update: extras,
      create: { userId: user.id, problemId: problem.id, source: input.kind === "mock" ? "mock" : "manual", language: "python", ...extras },
    });
    const review = await recordEvent(tx, user, submission.id, {
      grade: input.grade,
      minutes: input.minutes,
      mistakes: input.mistakes,
      kind: input.kind === "mock" ? "mock" : existing ? "resolve" : "solve",
    });
    const memory = (await recompute(tx, submission.id, user))!;
    return { submission, review, memory, problem };
  });
}

/**
 * Reset FSRS progress on one or more tracked problems back to due-today with fresh
 * short intervals, while keeping saved notes and solution code intact.
 */
export async function resetSubmissions(user: Scheduling, ids: string[]): Promise<number> {
  const owned = await prisma.submission.findMany({
    where: { userId: user.id, id: { in: [...new Set(ids)] } },
    select: { id: true },
  });
  const ownedIds = owned.map((s) => s.id);
  if (ownedIds.length === 0) return 0;

  const baselineAt = keyToDate(addDays(dayKey(new Date(), user.timezone), -1));
  const baseline = submissionMemoryData([{ reviewedAt: baselineAt, grade: 1, kind: "solve" }], user)!;

  await prisma.$transaction(async (tx) => {
    await tx.review.deleteMany({ where: { submissionId: { in: ownedIds } } });
    await tx.review.createMany({
      data: ownedIds.map((submissionId) => ({
        submissionId,
        kind: "solve",
        grade: 1,
        confirmed: true,
        reviewedAt: baselineAt,
      })),
    });
    await tx.submission.updateMany({
      where: { id: { in: ownedIds } },
      data: baseline.data,
    });
  });

  return ownedIds.length;
}

/** Remove one or more problems (and their cascaded review history) from the user's library. */
export async function removeSubmissions(userId: string, ids: string[]): Promise<number> {
  const { count } = await prisma.submission.deleteMany({
    where: { userId, id: { in: [...new Set(ids)] } },
  });
  return count;
}
