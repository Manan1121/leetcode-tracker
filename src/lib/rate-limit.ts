import { prisma } from "@/server/db";

const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
const MAX_FALLBACK_KEYS = 5_000;

interface Entry {
  count: number;
  resetTime: number;
}

const memoryStore = new Map<string, Entry>();

function memoryRateLimit(identifier: string, maxRequests: number, windowMs: number, now: number): boolean {
  const existing = memoryStore.get(identifier);
  if (!existing || existing.resetTime <= now) {
    if (memoryStore.size >= MAX_FALLBACK_KEYS) {
      for (const [key, entry] of memoryStore) {
        if (entry.resetTime <= now) memoryStore.delete(key);
      }
      if (memoryStore.size >= MAX_FALLBACK_KEYS) {
        const oldest = memoryStore.keys().next().value;
        if (oldest !== undefined) memoryStore.delete(oldest);
      }
    }
    memoryStore.set(identifier, { count: 1, resetTime: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) return false;
  existing.count++;
  return true;
}

export function resetMemoryRateLimits() {
  memoryStore.clear();
}

/**
 * Shared rate limiter backed by PostgreSQL so limits hold across serverless
 * instances, falling back to bounded in-memory tracking if the table or DB is unavailable.
 */
export async function rateLimit(
  identifier: string,
  maxRequests: number = 5,
  windowMs: number = DEFAULT_WINDOW_MS
): Promise<boolean> {
  const now = Date.now();
  if (!process.env.DATABASE_URL) {
    return memoryRateLimit(identifier, maxRequests, windowMs, now);
  }
  try {
    const nowDate = new Date(now);
    const nextReset = new Date(now + windowMs);
    const rows = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt")
      VALUES (${identifier}, 1, ${nextReset})
      ON CONFLICT ("key") DO UPDATE
      SET "count" = CASE WHEN "RateLimit"."resetAt" <= ${nowDate} THEN 1 ELSE "RateLimit"."count" + 1 END,
          "resetAt" = CASE WHEN "RateLimit"."resetAt" <= ${nowDate} THEN ${nextReset} ELSE "RateLimit"."resetAt" END
      RETURNING "count"
    `;
    if (Math.random() < 0.02) {
      void prisma.rateLimit.deleteMany({ where: { resetAt: { lt: nowDate } } }).catch(() => {});
    }
    return (rows[0]?.count ?? 1) <= maxRequests;
  } catch {
    return memoryRateLimit(identifier, maxRequests, windowMs, now);
  }
}

type HeaderSource = Pick<Request, "headers"> | { headers?: Headers | Record<string, string | string[] | undefined> } | undefined;

function readHeader(source: HeaderSource, name: string): string | null {
  const headers = source?.headers;
  if (!headers) return null;
  if (typeof (headers as Headers).get === "function") return (headers as Headers).get(name);
  const raw = (headers as Record<string, string | string[] | undefined>)[name] ?? (headers as Record<string, string | string[] | undefined>)[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0] ?? null;
  return raw ?? null;
}

export function getRateLimitIdentifier(source?: HeaderSource): string {
  // Prefer platform-verified headers; for generic X-Forwarded-For, take the last proxy-appended hop rather than a client-prepended one.
  const vercelIp = readHeader(source, "x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const cfIp = readHeader(source, "cf-connecting-ip")?.trim();
  const realIp = readHeader(source, "x-real-ip")?.trim();
  const forwarded = readHeader(source, "x-forwarded-for")?.split(",").at(-1)?.trim();
  const ip = vercelIp || cfIp || realIp || forwarded || "unknown";
  return `ip:${ip}`;
}
