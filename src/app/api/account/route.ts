import { deleteAccountSchema } from "@/lib/validations/auth";
import { rateLimit } from "@/lib/rate-limit";
import { deleteAccount } from "@/server/account";
import { ApiError, route } from "@/server/api";

export const DELETE = route(deleteAccountSchema, async ({ user, input }) => {
  if (!(await rateLimit(`password:${user.id}`, 10))) throw new ApiError(429, "Too many tries. Wait 15 minutes, then try again.");
  await deleteAccount(user, input.password);
});
