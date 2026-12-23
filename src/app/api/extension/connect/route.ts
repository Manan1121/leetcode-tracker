import { connectSchema } from "@/lib/validations/practice";
import { ApiError, route } from "@/server/api";
import { prisma } from "@/server/db";
import { connectionFor, extensionUser } from "@/server/extension";

/** The extension's first call: checks its code and says which browser it is. */
export const POST = route(
  connectSchema,
  async ({ user, input, request }) => {
    const connection = await connectionFor(request);
    // Each code connects one browser, so a copy left on a clipboard is useless.
    const { count } = await prisma.extensionConnection.updateMany({
      where: { id: connection?.id ?? "", browser: null },
      data: { browser: input.browser },
    });
    if (count === 0) throw new ApiError(401, "That code has already been used.");
    return { id: user.id, account: user.name || user.email };
  },
  extensionUser
);

export const DELETE = route(
  null,
  async ({ request }) => {
    const connection = await connectionFor(request);
    await prisma.extensionConnection.deleteMany({ where: { id: connection?.id ?? "" } });
  },
  extensionUser
);
