import { mockSchema } from "@/lib/validations/practice";
import { route } from "@/server/api";
import { prisma } from "@/server/db";

export const POST = route(mockSchema, async ({ user, input }) => {
  const mock = await prisma.mockSession.create({ data: { userId: user.id, ...input } });
  return { id: mock.id };
});
