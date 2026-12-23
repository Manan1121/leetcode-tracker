import { route } from "@/server/api";
import { syncLeetCode } from "@/server/sync";

export const POST = route(null, ({ user }) => syncLeetCode(user));
