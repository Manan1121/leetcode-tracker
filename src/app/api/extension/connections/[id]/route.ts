import { route } from "@/server/api";
import { prisma } from "@/server/db";

export const DELETE = route<never, { id: string }>(null, async ({ user, params }) => {
  await prisma.extensionConnection.deleteMany({ where: { id: params.id, userId: user.id } });
});
