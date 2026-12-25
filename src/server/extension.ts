import { createHash, randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import { prisma } from "./db";

const PREFIX = "lct_";
const TOUCH_EVERY_MS = 60_000;

// Tokens are long and random, so a plain hash is enough: there is nothing to guess.
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** A new code for one browser. It can only be shown once. Replaces codes that were never used. */
export async function createConnection(userId: string) {
  const token = PREFIX + randomBytes(32).toString("base64url");
  const [, connection] = await prisma.$transaction([
    prisma.extensionConnection.deleteMany({ where: { userId, browser: null } }),
    prisma.extensionConnection.create({ data: { userId, tokenHash: hash(token) } }),
  ]);
  return { id: connection.id, token };
}

const tokenFrom = (request: Request) => {
  const [scheme, token] = (request.headers.get("authorization") ?? "").split(" ");
  return scheme === "Bearer" && token?.startsWith(PREFIX) ? token : null;
};

export async function connectionFor(request: Request) {
  const token = tokenFrom(request);
  return token ? prisma.extensionConnection.findUnique({ where: { tokenHash: hash(token) }, include: { user: true } }) : null;
}

/** Signs in a request from the extension. Its token works on /api/extension only. */
export async function extensionUser(request: Request): Promise<User | null> {
  const connection = await connectionFor(request);
  if (!connection) return null;
  if (Date.now() - (connection.lastUsedAt?.getTime() ?? 0) > TOUCH_EVERY_MS) {
    // updateMany: the connection may be removed at this very moment.
    await prisma.extensionConnection.updateMany({ where: { id: connection.id }, data: { lastUsedAt: new Date() } });
  }
  return connection.user;
}
