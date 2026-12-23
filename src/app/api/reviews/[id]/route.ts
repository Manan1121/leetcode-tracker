import { rateSchema } from "@/lib/validations/practice";
import { route } from "@/server/api";
import { deleteReview, rateReview, undoReview } from "@/server/memory";

export const PATCH = route<typeof rateSchema, { id: string }>(rateSchema, async ({ user, input, params }) => {
  const memory = await rateReview(user, params.id, input);
  return { dueDay: memory.dueDay, interval: memory.interval };
});

export const DELETE = route<never, { id: string }>(null, ({ user, params, request }) =>
  new URL(request.url).searchParams.has("undo") ? undoReview(user, params.id) : deleteReview(user, params.id)
);
