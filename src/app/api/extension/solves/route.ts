import { captureSchema } from "@/lib/validations/practice";
import { route } from "@/server/api";
import { extensionUser } from "@/server/extension";
import { captureSolve } from "@/server/sync";

export const POST = route(captureSchema, ({ user, input }) => captureSolve(user, input), extensionUser);
