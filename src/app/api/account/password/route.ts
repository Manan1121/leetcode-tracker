import { changePasswordSchema } from "@/lib/validations/auth";
import { rateLimit } from "@/lib/rate-limit";
import { changePassword } from "@/server/account";
import { ApiError, route } from "@/server/api";

export const POST = route(changePasswordSchema, async ({ user, input }) => {
  if (!(await rateLimit(`password:${user.id}`, 10))) throw new ApiError(429, "Too many tries. Wait 15 minutes, then try again.");
  await changePassword(user, input.current, input.password);
});
