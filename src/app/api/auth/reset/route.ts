import { resetSchema } from "@/lib/validations/auth";
import { resetPassword } from "@/server/account";
import { publicRoute } from "@/server/api";

export const POST = publicRoute(resetSchema, "reset", 10, ({ token, password }) => resetPassword(token, password));
