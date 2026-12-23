import { captureRateSchema } from "@/lib/validations/practice";
import { route } from "@/server/api";
import { extensionUser } from "@/server/extension";
import { rateReview } from "@/server/memory";

export const PATCH = route<typeof captureRateSchema, { id: string }>(
  captureRateSchema,
  async ({ user, params, input }) => ({ nextReview: (await rateReview(user, params.id, input)).dueDay }),
  extensionUser
);
