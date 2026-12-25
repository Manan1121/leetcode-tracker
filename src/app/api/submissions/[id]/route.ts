import { submissionSchema } from "@/lib/validations/practice";
import { route } from "@/server/api";
import { prisma } from "@/server/db";
import { ownSubmission } from "@/server/memory";

export const PATCH = route<typeof submissionSchema, { id: string }>(submissionSchema, async ({ user, input, params }) => {
  await ownSubmission(user.id, params.id);
  await prisma.submission.update({ where: { id: params.id }, data: input });
});

export const DELETE = route<never, { id: string }>(null, async ({ user, params }) => {
  await ownSubmission(user.id, params.id);
  await prisma.submission.delete({ where: { id: params.id } });
});
