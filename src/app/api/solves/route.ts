import { solveSchema } from "@/lib/validations/practice";
import { route } from "@/server/api";
import { logSolve } from "@/server/memory";

export const POST = route(solveSchema, async ({ user, input }) => {
  const { submission, review, memory, problem } = await logSolve(user, input);
  return { submissionId: submission.id, reviewId: review.id, title: problem.title, dueDay: memory.dueDay, interval: memory.interval };
});
