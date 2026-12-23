import type { Metadata } from "next";
import { MockInterview } from "@/components/mock/mock-interview";
import { CATALOG, patternName } from "@/lib/core/patterns";
import { MockHistory } from "@/components/progress/mock-history";
import { getMocks } from "@/server/progress";
import { prisma } from "@/server/db";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Mock interview" };

export default async function MockPage() {
  const user = await requireUser();
  const [rows, mocks] = await Promise.all([
    prisma.submission.findMany({ where: { userId: user.id }, select: { problem: { select: { titleSlug: true } } } }),
    getMocks(user),
  ]);
  const solved = new Set(rows.map((r) => r.problem.titleSlug));
  const problems = CATALOG.filter((p) => !p.paidOnly).map((p) => ({
    slug: p.slug,
    title: p.title,
    difficulty: p.difficulty,
    solved: solved.has(p.slug),
    pattern: patternName(p.pattern),
  }));

  return <MockInterview userId={user.id} problems={problems} history={mocks.length > 0 && <MockHistory mocks={mocks} />} />;
}
