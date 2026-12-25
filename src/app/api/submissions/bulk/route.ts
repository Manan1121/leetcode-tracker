import { bulkSubmissionsSchema } from "@/lib/validations/practice";
import { route } from "@/server/api";
import { removeSubmissions, resetSubmissions } from "@/server/memory";

export const POST = route(bulkSubmissionsSchema, async ({ user, input }) => {
  const count =
    input.action === "reset"
      ? await resetSubmissions(user, input.ids)
      : await removeSubmissions(user.id, input.ids);
  return { count };
});
