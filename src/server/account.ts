import { createHash, randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import bcrypt from "bcryptjs";
import { sendPasswordReset } from "@/lib/email/service";
import { ApiError } from "./api";
import { prisma } from "./db";

const BCRYPT_ROUNDS = 12;
const RESET_MS = 60 * 60_000;
const RESET = "reset:";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** Emails a reset link if there is such an account. Callers must answer the same way either way. */
export async function requestReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return;
  const token = randomBytes(32).toString("base64url");
  const identifier = RESET + user.id;
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier } }),
    prisma.verificationToken.create({ data: { identifier, token: hash(token), expires: new Date(Date.now() + RESET_MS) } }),
  ]);
  await sendPasswordReset(user, token);
}

const EXPIRED = "This link has expired or was already used. Ask for a new one.";

export async function resetPassword(token: string, password: string) {
  const where = { token: hash(token), identifier: { startsWith: RESET }, expires: { gt: new Date() } };
  const found = await prisma.verificationToken.findFirst({ where });
  if (!found) throw new ApiError(400, EXPIRED);
  const hashed = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const id = found.identifier.slice(RESET.length);
  await prisma.$transaction(async (tx) => {
    // Deleting is what claims the link, so two requests can't both use it.
    const { count } = await tx.verificationToken.deleteMany({ where });
    if (count === 0) throw new ApiError(400, EXPIRED);
    await tx.user.update({ where: { id }, data: { password: hashed, sessionVersion: { increment: 1 } } });
    // Whoever lost the password may not be the one who connected these.
    await tx.extensionConnection.deleteMany({ where: { userId: id } });
  });
}

async function checkPassword(user: User, password: string | undefined) {
  if (!user.password) return;
  if (!password || !(await bcrypt.compare(password, user.password))) throw new ApiError(400, "That isn't your current password.");
}

export async function changePassword(user: User, current: string, password: string) {
  if (!user.password) throw new ApiError(400, "You sign in with Google, so there's no password to change.");
  await checkPassword(user, current);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { password: await bcrypt.hash(password, BCRYPT_ROUNDS), sessionVersion: { increment: 1 } } }),
    prisma.verificationToken.deleteMany({ where: { identifier: RESET + user.id } }),
  ]);
}

/** Removes the account and, by cascade, everything in it. */
export async function deleteAccount(user: User, password: string | undefined) {
  await checkPassword(user, password);
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier: RESET + user.id } }),
    prisma.user.delete({ where: { id: user.id } }),
  ]);
}
