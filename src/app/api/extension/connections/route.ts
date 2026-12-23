import { route } from "@/server/api";
import { createConnection } from "@/server/extension";

/** From Settings, signed in normally: make a code for the extension. */
export const POST = route(null, ({ user }) => createConnection(user.id));
