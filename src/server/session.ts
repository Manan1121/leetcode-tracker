import { cache } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import type { User } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "./db";

export const currentUser = cache(async (): Promise<User | null> => {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  return user?.sessionVersion === session.user.sessionVersion ? user : null;
});

/** For pages: sends signed-out visitors to the login page. */
export async function requireUser(): Promise<User> {
  return (await currentUser()) ?? redirect("/login");
}
