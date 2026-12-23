import { route } from "@/server/api";
import { prisma } from "@/server/db";

export const GET = route(null, async ({ user }) => {
  const [submissions, mocks, lists] = await Promise.all([
    prisma.submission.findMany({ where: { userId: user.id }, include: { problem: true, reviews: { orderBy: { reviewedAt: "asc" } } } }),
    prisma.mockSession.findMany({ where: { userId: user.id } }),
    prisma.studyList.findMany({ where: { userId: user.id } }),
  ]);
  return new Response(JSON.stringify({ exportedAt: new Date().toISOString(), submissions, mocks, lists }, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="leetcode-tracker-export.json"' },
  });
});
