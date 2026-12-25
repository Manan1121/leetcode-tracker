import { after } from "next/server";
import { emailEnabled } from "@/lib/email/service";
import { rateLimit } from "@/lib/rate-limit";
import { forgotSchema } from "@/lib/validations/auth";
import { requestReset } from "@/server/account";
import { ApiError, publicRoute } from "@/server/api";

export const POST = publicRoute(forgotSchema, "forgot", 10, async ({ email }) => {
  if (!emailEnabled()) throw new ApiError(503, "This site can't send email yet, so passwords can't be reset.");
  // The answer is the same, and just as quick, whether or not the account exists.
  if (await rateLimit(`forgot-email:${email}`, 3)) {
    after(() => requestReset(email).catch((error) => console.error("Password reset request failed:", error)));
  }
});
