import { reviewSchema } from "@/lib/validations/practice";
import { route } from "@/server/api";
import { addReview } from "@/server/memory";

export const POST = route(reviewSchema, async ({ user, input }) => {
  const { submissionId, ...event } = input;
  const { review, memory } = await addReview(user, submissionId, event);
  return { reviewId: review.id, dueDay: memory.dueDay, interval: memory.interval };
});
