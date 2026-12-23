import type { Review, User } from "@prisma/client";
import { dayKey } from "@/lib/core/dates";
import { previewIntervals, suggestForSolve, type Grade } from "@/lib/core/memory";
import { fromLeetCode } from "@/lib/languages";
import { ApiError } from "./api";
import { prisma } from "./db";
import { ensureProblems, recentAccepted, type AcceptedSolve } from "./leetcode";
import { ensureMemory, recompute, toEvents, type Tx } from "./memory";

/** An evening solve is often logged by hand the next morning. */
const LOGGED_LATER_MS = 12 * 3_600_000;
export const SYNC_EVERY_MS = 60_000;

export const isStale = (user: Pick<User, "leetcodeUsername" | "lastSyncedAt">) =>
  !!user.leetcodeUsername && Date.now() - (user.lastSyncedAt?.getTime() ?? 0) > SYNC_EVERY_MS;

/**
 * Import accepted solves from the public LeetCode profile. Each becomes an
 * unconfirmed "Good" so it is scheduled at once, and can be rated later.
 */
export async function syncLeetCode(user: User): Promise<{ imported: number; mayHaveMissed: boolean; totalSeen: number }> {
  if (!user.leetcodeUsername) throw new ApiError(400, "Add your LeetCode username in Settings first.");
  await ensureMemory(user);
  const solves = await recentAccepted(user.leetcodeUsername);
  const seen = new Set(
    (
      await prisma.syncedSolve.findMany({
        where: { userId: user.id, submissionId: { in: solves.map((s) => s.id) } },
        select: { submissionId: true },
      })
    ).map((s) => s.submissionId)
  );
  const fresh = solves.filter((s) => !seen.has(s.id)).sort((a, b) => a.solvedAt.getTime() - b.solvedAt.getTime());
  const problems = await ensureProblems(fresh.map((s) => s.titleSlug));

  let imported = 0;
  for (const solve of fresh) {
    const problem = problems.get(solve.titleSlug);
    if (!problem) continue;
    const result = await prisma.$transaction((tx) => importSolve(tx, user, problem.id, solve));
    if (result?.added) imported++;
  }
  await prisma.user.update({ where: { id: user.id }, data: { lastSyncedAt: new Date() } });
  // The profile only lists 20; if all were new since last time, older ones may be hidden.
  return { imported, mayHaveMissed: !!user.lastSyncedAt && fresh.length >= 20, totalSeen: solves.length };
}

/** The event that already stands for a solve: logged by hand, or another submission that day. */
function sameSolve(reviews: Review[], solvedAt: Date, timezone: string) {
  const day = dayKey(solvedAt, timezone);
  return reviews.find((r) => {
    const later = r.reviewedAt.getTime() - solvedAt.getTime();
    return r.kind !== "recall" && (dayKey(r.reviewedAt, timezone) === day || (later >= 0 && later < LOGGED_LATER_MS));
  });
}

/**
 * Record one accepted LeetCode submission, however it reached us. Returns null
 * if that submission was recorded before. `added` is false when an existing
 * event already covers it.
 */
async function importSolve(tx: Tx, user: User, problemId: number, solve: AcceptedSolve) {
  // skipDuplicates makes overlapping imports safe: only one claims the solve.
  const claim = await tx.syncedSolve.createMany({
    data: [{ userId: user.id, submissionId: solve.id, titleSlug: solve.titleSlug, solvedAt: solve.solvedAt }],
    skipDuplicates: true,
  });
  if (claim.count === 0) return null;

  const existing = await tx.submission.findUnique({
    where: { userId_problemId: { userId: user.id, problemId } },
    include: { reviews: true },
  });
  const covered = existing && sameSolve(existing.reviews, solve.solvedAt, user.timezone);
  if (covered) return { added: false, reviewId: covered.id };

  const submission =
    existing ??
    (await tx.submission.create({
      data: { userId: user.id, problemId, solvedAt: solve.solvedAt, language: fromLeetCode(solve.lang), source: "leetcode" },
    }));
  const review = await tx.review.create({
    data: { submissionId: submission.id, kind: existing ? "resolve" : "solve", grade: 3, confirmed: false, reviewedAt: solve.solvedAt },
  });
  await recompute(tx, submission.id, user);
  return { added: true, reviewId: review.id };
}

export interface Capture {
  submissionId: string;
  slug: string;
  language: string;
  code?: string | null;
  failedAttempts: number;
  minutes?: number | null;
  solvedAt: string;
  grade?: Grade;
}

/**
 * Record a solve the browser extension watched. Username sync may have brought
 * in the same submission first, so this adds to that event instead of making
 * another. Safe to send twice.
 */
export async function captureSolve(user: User, input: Capture) {
  await ensureMemory(user);
  const problem = (await ensureProblems([input.slug])).get(input.slug);
  if (!problem) throw new ApiError(404, "LeetCode doesn't have that problem.");
  // The browser's clock may run fast.
  const solvedAt = new Date(Math.min(Date.parse(input.solvedAt), Date.now()));

  return prisma.$transaction(async (tx) => {
    const imported = await importSolve(tx, user, problem.id, { id: input.submissionId, titleSlug: input.slug, solvedAt, lang: input.language });
    const submission = await tx.submission.findUnique({
      where: { userId_problemId: { userId: user.id, problemId: problem.id } },
      include: { reviews: true },
    });
    let review = submission?.reviews.find((r) => r.id === imported?.reviewId);
    if (!imported && submission) {
      const claimed = await tx.syncedSolve.findUniqueOrThrow({
        where: { userId_submissionId: { userId: user.id, submissionId: input.submissionId } },
      });
      review = sameSolve(submission.reviews, claimed.solvedAt, user.timezone);
    }
    // Recorded before and deleted since: leave it deleted.
    if (!submission || !review) return { logged: false as const };

    const code = input.code || null;
    const saved = await tx.review.update({
      where: { id: review.id },
      data: {
        failedAttempts: review.failedAttempts ?? input.failedAttempts,
        timeSpent: review.timeSpent ?? input.minutes ?? null,
        ...(code ? { code } : {}),
        ...(input.grade && !review.confirmed ? { grade: input.grade, confirmed: true } : {}),
      },
    });
    // Replace the saved solution only if it's empty or came from here, never one edited by hand.
    if (code && (!submission.solution || submission.reviews.some((r) => r.code === submission.solution))) {
      await tx.submission.update({ where: { id: submission.id }, data: { solution: code, language: fromLeetCode(input.language) } });
    }
    const memory = (await recompute(tx, submission.id, user))!;
    const others = submission.reviews.filter((r) => r.id !== saved.id);
    return {
      logged: true as const,
      reviewId: saved.id,
      title: problem.title,
      confirmed: saved.confirmed,
      grade: saved.grade,
      failedAttempts: saved.failedAttempts,
      minutes: saved.timeSpent,
      suggested: suggestForSolve(saved.timeSpent, problem.difficulty, saved.failedAttempts ?? 0),
      intervals: previewIntervals(toEvents(others, user.timezone), dayKey(saved.reviewedAt, user.timezone), user.desiredRetention),
      nextReview: memory.dueDay,
    };
  });
}
