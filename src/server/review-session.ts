import type { User } from "@prisma/client";
import { dayKey } from "@/lib/core/dates";
import { previewIntervals, recallOn } from "@/lib/core/memory";
import { patternName, patternOf } from "@/lib/core/patterns";
import { prisma } from "./db";
import { toEvents } from "./memory";
import { getToday, loadTracked, toTracked, type SessionCard } from "./today";

const PATTERN_CARDS = 5;

/** Cards for a review session: today's planned reviews, or one named problem. */
export async function getSession(user: User, options: { slug?: string; pattern?: string; kind?: "recall" | "resolve"; extraMinutes?: number }): Promise<SessionCard[]> {
  const today = dayKey(new Date(), user.timezone);
  let queue: { id: string; kind: "recall" | "resolve" }[];
  if (options.slug) {
    const one = await prisma.submission.findFirst({ where: { userId: user.id, problem: { titleSlug: options.slug } }, select: { id: true } });
    queue = one ? [{ id: one.id, kind: options.kind ?? "recall" }] : [];
  } else if (options.pattern) {
    // The weakest few, due or not: this is practice someone chose to do.
    queue = (await loadTracked(user))
      .map((s) => ({ id: s.id, ...toTracked(s, user.timezone) }))
      .filter((s) => s.pattern === options.pattern)
      .sort((a, b) => recallOn(a, today) - recallOn(b, today))
      .slice(0, PATTERN_CARDS)
      .map(({ id }) => ({ id, kind: "recall" as const }));
  } else {
    const data = await getToday(user, options.extraMinutes ?? 0);
    queue = data.items.flatMap((i) => (i.submissionId && i.kind !== "new" ? [{ id: i.submissionId, kind: i.kind }] : []));
  }
  const rows = await prisma.submission.findMany({
    where: { userId: user.id, id: { in: queue.map((q) => q.id) } },
    include: { problem: true, reviews: true },
  });
  return queue.flatMap(({ id, kind }) => {
    const s = rows.find((r) => r.id === id);
    if (!s) return [];
    const pattern = patternOf(s.problem.titleSlug, s.problem.topics);
    return [
      {
        submissionId: s.id,
        number: s.problem.id,
        title: s.problem.title,
        slug: s.problem.titleSlug,
        difficulty: s.problem.difficulty,
        pattern: pattern && patternName(pattern),
        kind,
        notes: s.notes,
        solution: s.solution,
        language: s.language,
        pastMistakes: [...new Set(s.reviews.flatMap((r) => r.mistakes))],
        intervals: previewIntervals(toEvents(s.reviews, user.timezone), today, user.desiredRetention),
      },
    ];
  });
}
