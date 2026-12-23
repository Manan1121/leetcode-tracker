import { NextResponse } from "next/server";
import type { User } from "@prisma/client";
import { z } from "zod";
import { getRateLimitIdentifier, rateLimit } from "@/lib/rate-limit";
import { currentUser } from "./session";

/** An error whose message is safe and useful to show. */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Context<P> = { params: Promise<P> };

/** What to send back when a handler throws. */
export function failure(error: unknown, request: Request) {
  if (error instanceof ApiError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof z.ZodError) {
    return NextResponse.json({ error: error.issues[0]?.message ?? "Check what you entered." }, { status: 400 });
  }
  console.error(`${request.method} ${new URL(request.url).pathname} failed:`, error);
  return NextResponse.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
}

/** The same as `route`, for people who aren't signed in. Limited to `max` tries per address in 15 minutes. */
export function publicRoute<S extends z.ZodType>(schema: S, name: string, max: number, handler: (input: z.output<S>) => Promise<unknown>) {
  return async (request: Request) => {
    try {
      if (!(await rateLimit(`${name}:${getRateLimitIdentifier(request)}`, max))) throw new ApiError(429, "Too many tries. Wait 15 minutes, then try again.");
      const input = schema.parse(await request.json().catch(() => ({})));
      return NextResponse.json((await handler(input)) ?? { ok: true });
    } catch (error) {
      return failure(error, request);
    }
  };
}

/** Wraps a route handler with sign-in, input validation and consistent errors. */
export function route<S extends z.ZodType, P = object>(
  schema: S | null,
  handler: (args: { user: User; input: z.output<S>; params: P; request: Request }) => Promise<unknown>,
  signedIn: (request: Request) => Promise<User | null> = currentUser
) {
  return async (request: Request, context: Context<P>) => {
    try {
      const user = await signedIn(request);
      if (!user) throw new ApiError(401, "Sign in to continue.");
      const raw = !schema
        ? undefined
        : request.method === "GET"
          ? Object.fromEntries(new URL(request.url).searchParams)
          : await request.json().catch(() => ({}));
      const input = schema ? schema.parse(raw) : undefined;
      const result = await handler({ user, input: input as z.output<S>, params: await context.params, request });
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (error) {
      return failure(error, request);
    }
  };
}
