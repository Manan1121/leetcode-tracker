import { searchSchema } from "@/lib/validations/practice";
import { route } from "@/server/api";
import { prisma } from "@/server/db";
import { searchProblems } from "@/server/leetcode";

export const GET = route(searchSchema, async ({ user, input }) => {
  const results = await searchProblems(input.q);
  const tracked = new Set(
    (
      await prisma.submission.findMany({
        where: { userId: user.id, problem: { titleSlug: { in: results.map((r) => r.slug) } } },
        select: { problem: { select: { titleSlug: true } } },
      })
    ).map((s) => s.problem.titleSlug)
  );
  return { results: results.map((r) => ({ ...r, tracked: tracked.has(r.slug) })) };
});
