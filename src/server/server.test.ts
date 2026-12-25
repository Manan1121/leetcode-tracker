import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Problem, Review, Submission, StudyList, SyncedSolve, User } from "@prisma/client";

const state = vi.hoisted(() => {
  let seq = 1;
  const nextId = (prefix: string) => `${prefix}_${seq++}`;

  const users = new Map<string, User>();
  const studyLists = new Map<string, StudyList>();
  const problems = new Map<number, Problem>();
  const submissions = new Map<string, Submission>();
  const reviews = new Map<string, Review>();
  const syncedSolves = new Map<string, SyncedSolve>();
  let transactionCalls = 0;

  const reset = () => {
    seq = 1;
    transactionCalls = 0;
    users.clear();
    studyLists.clear();
    problems.clear();
    submissions.clear();
    reviews.clear();
    syncedSolves.clear();
  };

  const project = <T extends Record<string, unknown>>(row: T, select?: Record<string, unknown>): T => {
    if (!select) return { ...row };
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(select)) {
      if (v) out[k] = row[k];
    }
    return out as T;
  };

  const attachSubmission = (s: Submission, opts?: { include?: Record<string, unknown>; select?: Record<string, unknown> }) => {
    const subReviews = [...reviews.values()]
      .filter((r) => r.submissionId === s.id)
      .sort((a, b) => a.reviewedAt.getTime() - b.reviewedAt.getTime());
    const problem = problems.get(s.problemId)!;

    if (opts?.select) {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(opts.select)) {
        if (!v) continue;
        if (k === "problem") out.problem = { ...problem };
        else if (k === "reviews") {
          const rSel = typeof v === "object" && v !== null && "select" in v ? (v as { select: Record<string, unknown> }).select : undefined;
          out.reviews = subReviews.map((r) => project(r as unknown as Record<string, unknown>, rSel));
        } else {
          out[k] = (s as unknown as Record<string, unknown>)[k];
        }
      }
      return out;
    }

    const out: Record<string, unknown> = { ...s };
    if (opts?.include?.problem) out.problem = { ...problem };
    if (opts?.include?.reviews) out.reviews = subReviews.map((r) => ({ ...r }));
    return out;
  };

  const client = {
    user: {
      findMany: vi.fn(async (args?: { where?: { OR?: Record<string, unknown>[] } }) => {
        const all = [...users.values()];
        const clauses = args?.where?.OR;
        if (!clauses) return all;
        return all.filter((u) =>
          clauses.some(
            (c) =>
              (c.emailNotifications === true && u.emailNotifications) ||
              (c.weeklySummary === true && u.weeklySummary) ||
              (typeof c.leetcodeUsername === "object" && u.leetcodeUsername !== null)
          )
        );
      }),
      findUnique: vi.fn(async ({ where }: { where: { id?: string; email?: string } }) => {
        if (where.id) return users.get(where.id) ?? null;
        if (where.email) return [...users.values()].find((u) => u.email === where.email) ?? null;
        return null;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<User> }) => {
        const current = users.get(where.id)!;
        const updated = { ...current, ...data, updatedAt: new Date() };
        users.set(where.id, updated);
        return updated;
      }),
    },
    problem: {
      findMany: vi.fn(async ({ where }: { where?: { titleSlug?: { in: string[] }; id?: { in: number[] } } }) => {
        return [...problems.values()].filter((p) => {
          if (where?.titleSlug?.in) return where.titleSlug.in.includes(p.titleSlug);
          if (where?.id?.in) return where.id.in.includes(p.id);
          return true;
        });
      }),
      upsert: vi.fn(async ({ where, update, create }: { where: { id: number }; update: Omit<Problem, "id">; create: Problem }) => {
        const existing = problems.get(where.id);
        const saved: Problem = existing ? { ...existing, ...update } : { ...create };
        problems.set(saved.id, saved);
        return saved;
      }),
    },
    submission: {
      findMany: vi.fn(async ({ where, include, select }: { where?: { userId?: string; stability?: null; id?: { in: string[] } }; include?: Record<string, unknown>; select?: Record<string, unknown> }) => {
        return [...submissions.values()]
          .filter(
            (s) =>
              (!where?.userId || s.userId === where.userId) &&
              (where?.stability === undefined || s.stability === where.stability) &&
              (!where?.id?.in || where.id.in.includes(s.id))
          )
          .map((s) => attachSubmission(s, { include, select }));
      }),
      findFirst: vi.fn(async ({ where, include }: { where: { id?: string; userId?: string }; include?: Record<string, unknown> }) => {
        const found = [...submissions.values()].find((s) => (!where.id || s.id === where.id) && (!where.userId || s.userId === where.userId));
        return found ? attachSubmission(found, { include }) : null;
      }),
      findUnique: vi.fn(async ({ where, include }: { where: { id?: string; userId_problemId?: { userId: string; problemId: number } }; include?: Record<string, unknown> }) => {
        const found = where.id
          ? submissions.get(where.id)
          : [...submissions.values()].find(
              (s) => s.userId === where.userId_problemId!.userId && s.problemId === where.userId_problemId!.problemId
            );
        return found ? attachSubmission(found, { include }) : null;
      }),
      create: vi.fn(async ({ data }: { data: Partial<Submission> & { userId: string; problemId: number } }) => {
        const now = new Date();
        const row: Submission = {
          id: nextId("sub"),
          userId: data.userId,
          problemId: data.problemId,
          solvedAt: data.solvedAt ?? now,
          timeSpent: data.timeSpent ?? null,
          personalDifficulty: data.personalDifficulty ?? null,
          notes: data.notes ?? null,
          solution: data.solution ?? null,
          language: data.language ?? "javascript",
          stability: data.stability ?? null,
          memoryDifficulty: data.memoryDifficulty ?? null,
          lapses: data.lapses ?? 0,
          source: data.source ?? "manual",
          lastReviewedAt: data.lastReviewedAt ?? null,
          nextReviewDate: data.nextReviewDate ?? null,
          reviewCount: data.reviewCount ?? 0,
          easeFactor: 2.5,
          interval: data.interval ?? 1,
          createdAt: now,
          updatedAt: now,
        };
        submissions.set(row.id, row);
        return row;
      }),
      upsert: vi.fn(
        async ({
          where,
          update,
          create,
        }: {
          where: { userId_problemId: { userId: string; problemId: number } };
          update: Partial<Submission>;
          create: Partial<Submission> & { userId: string; problemId: number };
        }) => {
          const existing = [...submissions.values()].find(
            (s) => s.userId === where.userId_problemId.userId && s.problemId === where.userId_problemId.problemId
          );
          if (existing) {
            const updated = { ...existing, ...update, updatedAt: new Date() };
            submissions.set(existing.id, updated);
            return updated;
          }
          return client.submission.create({ data: create });
        }
      ),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<Submission> }) => {
        const existing = submissions.get(where.id)!;
        const updated = { ...existing, ...data, updatedAt: new Date() };
        submissions.set(where.id, updated);
        return updated;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { id?: string | { in: string[] }; stability?: null }; data: Partial<Submission> }) => {
        const ids = typeof where.id === "string" ? [where.id] : where.id?.in ?? [...submissions.keys()];
        let count = 0;
        for (const id of ids) {
          const existing = submissions.get(id);
          if (!existing || (where.stability === null && existing.stability !== null)) continue;
          submissions.set(id, { ...existing, ...data });
          count++;
        }
        return { count };
      }),
      deleteMany: vi.fn(async ({ where }: { where: { userId?: string; id?: { in: string[] } } }) => {
        let count = 0;
        for (const [id, s] of submissions) {
          if (where.userId && s.userId !== where.userId) continue;
          if (where.id?.in && !where.id.in.includes(id)) continue;
          submissions.delete(id);
          for (const [rid, r] of reviews) if (r.submissionId === id) reviews.delete(rid);
          count++;
        }
        return { count };
      }),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const row = submissions.get(where.id)!;
        submissions.delete(where.id);
        for (const [id, r] of reviews) if (r.submissionId === where.id) reviews.delete(id);
        return row;
      }),
    },
    review: {
      findMany: vi.fn(async ({ where, select }: { where: { submissionId: string }; select?: Record<string, unknown> }) => {
        const list = [...reviews.values()]
          .filter((r) => r.submissionId === where.submissionId)
          .sort((a, b) => a.reviewedAt.getTime() - b.reviewedAt.getTime());
        return list.map((r) => project(r as unknown as Record<string, unknown>, select));
      }),
      findFirst: vi.fn(
        async ({
          where,
          orderBy,
        }: {
          where: {
            id?: string;
            submission?: { userId: string };
            submissionId?: string;
            kind?: { not: string };
            OR?: Array<{ confirmed?: boolean; failedAttempts?: { not: null } }>;
          };
          orderBy?: { reviewedAt: "asc" | "desc" };
        }) => {
          let list = [...reviews.values()].filter((r) => {
            if (where.id && r.id !== where.id) return false;
            if (where.submissionId && r.submissionId !== where.submissionId) return false;
            if (where.submission?.userId && submissions.get(r.submissionId)?.userId !== where.submission.userId) return false;
            if (where.kind?.not && r.kind === where.kind.not) return false;
            if (where.OR) {
              const matchesOr = where.OR.some(
                (clause) =>
                  (clause.confirmed !== undefined && r.confirmed === clause.confirmed) ||
                  (clause.failedAttempts?.not === null && r.failedAttempts !== null)
              );
              if (!matchesOr) return false;
            }
            return true;
          });
          if (orderBy?.reviewedAt) {
            const dir = orderBy.reviewedAt === "desc" ? -1 : 1;
            list = list.sort((a, b) => dir * (a.reviewedAt.getTime() - b.reviewedAt.getTime()));
          }
          return list[0] ? { ...list[0] } : null;
        }
      ),
      count: vi.fn(async ({ where }: { where: { submissionId: string; reviewedAt?: { lt: Date } } }) => {
        return [...reviews.values()].filter(
          (r) => r.submissionId === where.submissionId && (!where.reviewedAt?.lt || r.reviewedAt < where.reviewedAt.lt)
        ).length;
      }),
      create: vi.fn(async ({ data }: { data: Partial<Review> & { submissionId: string } }) => {
        const row: Review = {
          id: nextId("rev"),
          submissionId: data.submissionId,
          reviewedAt: data.reviewedAt ?? new Date(),
          difficulty: data.difficulty ?? null,
          grade: data.grade ?? 3,
          kind: data.kind ?? "recall",
          confirmed: data.confirmed ?? true,
          mistakes: data.mistakes ?? [],
          timeSpent: data.timeSpent ?? null,
          notes: data.notes ?? null,
          failedAttempts: data.failedAttempts ?? null,
          code: data.code ?? null,
          before: (data.before as Review["before"]) ?? null,
        };
        reviews.set(row.id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const existing = reviews.get(where.id)!;
        const patch: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(data)) {
          if (v === undefined) continue;
          patch[k] = typeof v === "symbol" || (typeof v === "object" && v !== null && "DbNull" in (v as object)) ? null : v;
        }
        // Prisma.DbNull serializes to an object instance rather than null
        if ("before" in data && data.before && typeof data.before === "object" && !("grade" in (data.before as object))) {
          patch.before = null;
        }
        const updated = { ...existing, ...patch } as Review;
        reviews.set(where.id, updated);
        return updated;
      }),
      createMany: vi.fn(async ({ data }: { data: Array<Partial<Review> & { submissionId: string }> }) => {
        for (const item of data) await client.review.create({ data: item });
        return { count: data.length };
      }),
      deleteMany: vi.fn(async ({ where }: { where: { submissionId?: { in: string[] } } }) => {
        let count = 0;
        for (const [id, r] of reviews) {
          if (where.submissionId?.in && !where.submissionId.in.includes(r.submissionId)) continue;
          reviews.delete(id);
          count++;
        }
        return { count };
      }),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const existing = reviews.get(where.id)!;
        reviews.delete(where.id);
        return existing;
      }),
    },
    syncedSolve: {
      findMany: vi.fn(async ({ where }: { where: { userId: string; submissionId?: { in: string[] } } }) => {
        return [...syncedSolves.values()].filter(
          (s) => s.userId === where.userId && (!where.submissionId?.in || where.submissionId.in.includes(s.submissionId))
        );
      }),
      findFirst: vi.fn(async ({ where }: { where: { userId: string; titleSlug: string; solvedAt: Date } }) => {
        return (
          [...syncedSolves.values()].find(
            (s) => s.userId === where.userId && s.titleSlug === where.titleSlug && s.solvedAt.getTime() === where.solvedAt.getTime()
          ) ?? null
        );
      }),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { userId_submissionId: { userId: string; submissionId: string } } }) => {
        const key = `${where.userId_submissionId.userId}:${where.userId_submissionId.submissionId}`;
        const row = syncedSolves.get(key);
        if (!row) throw new Error("Not found");
        return row;
      }),
      createMany: vi.fn(async ({ data }: { data: SyncedSolve[]; skipDuplicates?: boolean }) => {
        let count = 0;
        for (const item of data) {
          const key = `${item.userId}:${item.submissionId}`;
          if (!syncedSolves.has(key)) {
            syncedSolves.set(key, item);
            count++;
          }
        }
        return { count };
      }),
    },
    rateLimit: {
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
    studyList: {
      findFirst: vi.fn(async ({ where }: { where: { userId: string; focus: boolean } }) =>
        [...studyLists.values()].find((list) => list.userId === where.userId && list.focus === where.focus) ?? null
      ),
    },
    $queryRaw: vi.fn(async () => {
      throw new Error("DB disabled in unit test");
    }),
    $transaction: vi.fn(async (arg: unknown) => {
      transactionCalls++;
      if (typeof arg === "function") return (arg as (tx: typeof client) => Promise<unknown>)(client);
      if (Array.isArray(arg)) return Promise.all(arg);
      throw new Error("Unsupported transaction argument");
    }),
  };

  return {
    users,
    studyLists,
    problems,
    submissions,
    reviews,
    syncedSolves,
    client,
    reset,
    getTransactionCalls: () => transactionCalls,
    resetTransactionCalls: () => {
      transactionCalls = 0;
    },
  };
});

const leetcodeMocks = vi.hoisted(() => ({
  recentAccepted: vi.fn(),
}));

const emailMocks = vi.hoisted(() => ({
  sendDailyReminder: vi.fn(),
  sendWeeklySummary: vi.fn(),
}));

vi.mock("@/server/db", () => ({ prisma: state.client }));
vi.mock("@/server/leetcode", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/leetcode")>();
  return {
    ...actual,
    recentAccepted: leetcodeMocks.recentAccepted,
  };
});
vi.mock("@/lib/email/service", () => ({
  sendDailyReminder: emailMocks.sendDailyReminder,
  sendWeeklySummary: emailMocks.sendWeeklySummary,
}));

import { GET as runReminderCron } from "@/app/api/cron/send-reminders/route";
import { CATALOG } from "@/lib/core/patterns";
import { getRateLimitIdentifier, rateLimit, resetMemoryRateLimits } from "@/lib/rate-limit";
import { logSolve, recomputeAll, removeSubmissions, resetSubmissions, undoReview } from "@/server/memory";
import { getPattern } from "@/server/patterns";
import { captureSolve, syncLeetCode } from "@/server/sync";
import { getSession } from "@/server/review-session";
import { getToday, loadTracked } from "@/server/today";

function makeUser(overrides: Partial<User> = {}): User {
  const now = new Date("2026-12-22T15:00:00Z");
  const user: User = {
    id: overrides.id ?? "user_1",
    email: overrides.email ?? "alice@example.com",
    name: "Alice",
    password: null,
    sessionVersion: 0,
    image: null,
    emailVerified: null,
    createdAt: now,
    updatedAt: now,
    emailNotifications: true,
    reviewHour: 9,
    timezone: "UTC",
    weeklySummary: false,
    lastReminderOn: null,
    lastWeeklyOn: null,
    interviewDate: null,
    dailyMinutes: 45,
    desiredRetention: 0.9,
    leetcodeUsername: "alice_lc",
    lastSyncedAt: null,
    ...overrides,
  };
  state.users.set(user.id, user);
  return user;
}

describe("sync, extension capture, and undo deduplication", () => {
  beforeEach(() => {
    state.reset();
    resetMemoryRateLimits();
    vi.clearAllMocks();
  });

  it("merges extension capture into an already-synced LeetCode solve without double-counting", async () => {
    const user = makeUser();
    const solvedAt = new Date("2026-12-22T14:00:00Z");
    leetcodeMocks.recentAccepted.mockResolvedValueOnce([
      { id: "9001", titleSlug: "two-sum", solvedAt, lang: "python3" },
    ]);

    const syncResult = await syncLeetCode(user);
    expect(syncResult.imported).toBe(1);
    expect(state.reviews.size).toBe(1);

    const captured = await captureSolve(user, {
      submissionId: "9001",
      slug: "two-sum",
      language: "python3",
      code: "class Solution:\n    pass",
      failedAttempts: 2,
      minutes: 18,
      solvedAt: solvedAt.toISOString(),
      grade: 2,
    });

    expect(captured.logged).toBe(true);
    expect(state.submissions.size).toBe(1);
    expect(state.reviews.size).toBe(1);
    const [review] = [...state.reviews.values()];
    expect(review.confirmed).toBe(true);
    expect(review.grade).toBe(2);
    expect(review.failedAttempts).toBe(2);
    expect(review.timeSpent).toBe(18);
    expect(review.code).toContain("class Solution");

    const [submission] = [...state.submissions.values()];
    expect(submission.solution).toContain("class Solution");
  });

  it("skips duplicate profile sync after extension capture and preserves hand-edited solutions", async () => {
    const user = makeUser();
    const solvedAt = new Date("2026-12-22T14:00:00Z");

    await captureSolve(user, {
      submissionId: "9002",
      slug: "two-sum",
      language: "python3",
      code: "print('auto')",
      failedAttempts: 0,
      minutes: 10,
      solvedAt: solvedAt.toISOString(),
      grade: 4,
    });

    // Simulate user editing their saved solution by hand in Library
    const [sub] = [...state.submissions.values()];
    await state.client.submission.update({ where: { id: sub.id }, data: { solution: "print('hand-edited')" } });

    // Subsequent sync sees the same LeetCode submission ID
    leetcodeMocks.recentAccepted.mockResolvedValueOnce([
      { id: "9002", titleSlug: "two-sum", solvedAt, lang: "python3" },
    ]);
    const syncResult = await syncLeetCode(user);
    expect(syncResult.imported).toBe(0);
    expect(state.reviews.size).toBe(1);

    // Another extension solve records its own review code but leaves hand-edited submission.solution intact
    await captureSolve(user, {
      submissionId: "9003",
      slug: "two-sum",
      language: "python3",
      code: "print('newer auto')",
      failedAttempts: 1,
      minutes: 12,
      solvedAt: new Date("2026-12-23T14:00:00Z").toISOString(),
    });
    expect(state.submissions.get(sub.id)?.solution).toBe("print('hand-edited')");
  });

  it("merges manual rating onto an unconfirmed synced solve and restores it on undoReview", async () => {
    const user = makeUser();
    const solvedAt = new Date();
    leetcodeMocks.recentAccepted.mockResolvedValueOnce([
      { id: "9010", titleSlug: "valid-anagram", solvedAt, lang: "python3" },
    ]);
    await syncLeetCode(user);

    const logged = await logSolve(user, {
      slug: "valid-anagram",
      grade: 4,
      minutes: 9,
      mistakes: ["edge-case"],
    });
    expect(state.reviews.size).toBe(1);
    expect(logged.review.confirmed).toBe(true);
    expect(logged.review.grade).toBe(4);

    // Undoing the rating restores the unconfirmed synced solve instead of deleting it
    await undoReview(user, logged.review.id);
    expect(state.reviews.size).toBe(1);
    const restored = state.reviews.get(logged.review.id)!;
    expect(restored.confirmed).toBe(false);
    expect(restored.grade).toBe(3);
    expect(restored.before).toBeNull();
  });

  it("deletes both review and submission when undoing a sole manual solve", async () => {
    const user = makeUser();
    const { review } = await logSolve(user, { slug: "contains-duplicate", grade: 3, minutes: 8 });
    expect(state.submissions.size).toBe(1);

    await undoReview(user, review.id);
    expect(state.reviews.size).toBe(0);
    expect(state.submissions.size).toBe(0);
  });
});

describe("batched recomputeAll and lightweight loadTracked", () => {
  beforeEach(() => {
    state.reset();
    vi.clearAllMocks();
  });

  it("omits heavy code and solution fields in loadTracked and batches recomputeAll into a single transaction", async () => {
    const user = makeUser();
    for (const slug of ["two-sum", "valid-anagram", "contains-duplicate"]) {
      await captureSolve(user, {
        submissionId: String(1000 + state.submissions.size),
        slug,
        language: "python3",
        code: "x".repeat(5_000),
        failedAttempts: 0,
        minutes: 12,
        solvedAt: "2026-12-20T12:00:00.000Z",
        grade: 3,
      });
    }

    const tracked = await loadTracked(user);
    expect(tracked).toHaveLength(3);
    for (const row of tracked) {
      expect("solution" in row).toBe(false);
      expect("code" in row.reviews[0]).toBe(false);
    }

    const beforeIntervals = [...state.submissions.values()].map((s) => s.interval);
    state.resetTransactionCalls();
    await recomputeAll({ ...user, desiredRetention: 0.95 });
    // 3 submissions fit inside one batch of 100 -> 1 transaction instead of 3
    expect(state.getTransactionCalls()).toBe(1);
    const afterIntervals = [...state.submissions.values()].map((s) => s.interval);
    expect(afterIntervals.every((intv, i) => intv <= beforeIntervals[i])).toBe(true);
  });
});

describe("rate limiting and proxy IP extraction", () => {
  beforeEach(() => {
    resetMemoryRateLimits();
    delete process.env.DATABASE_URL;
  });

  it("prefers platform-verified IP headers and resists client-prepended X-Forwarded-For spoofing", () => {
    const spoofed = new Request("https://tracker.example/api/auth/register", {
      headers: { "x-forwarded-for": "1.2.3.4, 203.0.113.50" },
    });
    expect(getRateLimitIdentifier(spoofed)).toBe("ip:203.0.113.50");

    const vercel = new Request("https://tracker.example/api/auth/register", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 203.0.113.50",
        "x-vercel-forwarded-for": "198.51.100.7",
      },
    });
    expect(getRateLimitIdentifier(vercel)).toBe("ip:198.51.100.7");
  });

  it("enforces request limits within the window and resets after expiry", async () => {
    expect(await rateLimit("test:key", 2, 50)).toBe(true);
    expect(await rateLimit("test:key", 2, 50)).toBe(true);
    expect(await rateLimit("test:key", 2, 50)).toBe(false);

    await new Promise((r) => setTimeout(r, 60));
    expect(await rateLimit("test:key", 2, 50)).toBe(true);
  });
});

describe("cron reminder concurrency and fault isolation", () => {
  beforeEach(() => {
    state.reset();
    vi.clearAllMocks();
  });

  it("processes active users concurrently and isolates per-user sync failures", async () => {
    for (let i = 1; i <= 8; i++) {
      makeUser({
        id: `u_${i}`,
        email: `u${i}@example.com`,
        leetcodeUsername: `lc_${i}`,
        emailNotifications: true,
        weeklySummary: false,
      });
    }
    // Inactive user with no sync or notifications enabled should be filtered out
    makeUser({
      id: "u_inactive",
      email: "inactive@example.com",
      leetcodeUsername: null,
      emailNotifications: false,
      weeklySummary: false,
    });

    let active = 0;
    let peakConcurrency = 0;
    leetcodeMocks.recentAccepted.mockImplementation(async (username: string) => {
      active++;
      peakConcurrency = Math.max(peakConcurrency, active);
      await new Promise((r) => setTimeout(r, 25));
      active--;
      if (username === "lc_3") throw new Error("LeetCode timeout");
      return [];
    });
    emailMocks.sendDailyReminder.mockResolvedValue("sent");

    const response = await runReminderCron(new Request("http://localhost:3000/api/cron/send-reminders"));
    expect(response.status).toBe(200);
    const body = await response.json();

    expect(body.users).toBe(8);
    expect(body.synced).toBe(7);
    expect(body.syncFailed).toBe(1);
    expect(body.dailySent).toBe(8);
    expect(peakConcurrency).toBeGreaterThan(1);
    expect(peakConcurrency).toBeLessThanOrEqual(5);
  });
});

describe("pattern full problem list and Today synced solve previews", () => {
  beforeEach(() => {
    state.reset();
    vi.clearAllMocks();
  });

  it("returns the complete list of problems in a pattern with solved status and Blind 75 ordering", async () => {
    const user = makeUser();
    await logSolve(user, { slug: "two-sum", grade: 4, minutes: 8 });

    const data = await getPattern(user, "arrays-hashing");
    const expectedCount = CATALOG.filter((p) => p.pattern === "arrays-hashing").length;
    expect(data.allProblems).toHaveLength(expectedCount);

    const twoSum = data.allProblems.find((p) => p.slug === "two-sum")!;
    expect(twoSum.solved).toBe(true);
    expect(twoSum.recall).toBeGreaterThan(0.9);
    expect(data.allProblems.some((p) => !p.solved)).toBe(true);
  });

  it("includes interval previews and extension stats on unrated Today solves", async () => {
    const user = makeUser();
    await captureSolve(user, {
      submissionId: "777",
      slug: "two-sum",
      language: "python3",
      code: "pass",
      failedAttempts: 1,
      minutes: 15,
      solvedAt: "2026-12-22T12:00:00.000Z",
    });

    const today = await getToday(user);
    expect(today.toRate).toHaveLength(1);
    expect(today.toRate[0].minutes).toBe(15);
    expect(today.toRate[0].failedAttempts).toBe(1);
    expect(today.toRate[0].intervals[3]).toBeGreaterThan(0);
  });
});

describe("library bulk reset and remove", () => {
  beforeEach(() => {
    state.reset();
    vi.clearAllMocks();
  });

  it("resets FSRS progress to due-today while preserving saved notes and code, and removes selected problems safely", async () => {
    const user = makeUser();
    const otherUser = makeUser({ id: "user_2", email: "bob@example.com" });

    const s1 = await logSolve(user, {
      slug: "two-sum",
      grade: 4,
      minutes: 6,
      notes: "Use a hash map",
      solution: "def twoSum(): pass",
    });
    const s2 = await logSolve(user, { slug: "valid-anagram", grade: 4, minutes: 7 });
    const other = await logSolve(otherUser, { slug: "contains-duplicate", grade: 3, minutes: 9 });

    // Resetting s1 + attempting to pass otherUser's submission ID only resets user's own problem
    const resetCount = await resetSubmissions(user, [s1.submission.id, other.submission.id]);
    expect(resetCount).toBe(1);

    const afterReset = state.submissions.get(s1.submission.id)!;
    expect(afterReset.notes).toBe("Use a hash map");
    expect(afterReset.solution).toBe("def twoSum(): pass");
    expect(afterReset.interval).toBe(1);
    expect(afterReset.reviewCount).toBe(0);

    const today = await getToday(user);
    expect(today.items.some((i) => i.slug === "two-sum" && i.kind === "resolve")).toBe(true);

    // Removing s2 + otherUser's ID only deletes user's s2
    const removedCount = await removeSubmissions(user.id, [s2.submission.id, other.submission.id]);
    expect(removedCount).toBe(1);
    expect(state.submissions.has(s2.submission.id)).toBe(false);
    expect(state.submissions.has(other.submission.id)).toBe(true);
  });
});


describe("company-only Today plans", () => {
  beforeEach(() => {
    state.reset();
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-25T15:00:00Z"));
  });

  afterEach(() => vi.useRealTimers());

  function selectList(slugs: string[], id = "acme", userId = "user_1") {
    for (const list of state.studyLists.values()) {
      if (list.userId === userId) list.focus = false;
    }
    for (const slug of slugs) {
      const p = CATALOG.find((p) => p.slug === slug)!;
      state.problems.set(p.id, { id: p.id, title: p.title, titleSlug: p.slug, difficulty: p.difficulty, topics: p.topics, paidOnly: p.paidOnly });
    }
    state.studyLists.set(id, { id, userId, name: id === "acme" ? "Acme" : "Other company", slugs, focus: true, createdAt: new Date() });
  }

  async function dueProblem(user: User, slug: string) {
    const { submission } = await logSolve(user, { slug, grade: 3, minutes: 5 });
    const row = state.submissions.get(submission.id)!;
    row.solvedAt = new Date("2026-12-01T12:00:00Z");
    row.lastReviewedAt = new Date("2026-12-01T12:00:00Z");
    row.nextReviewDate = new Date("2026-12-24T00:00:00Z");
    for (const review of state.reviews.values()) {
      if (review.submissionId === row.id) review.reviewedAt = row.solvedAt;
    }
    return row;
  }

  it("restricts new questions and due reviews to the active list, even with extra time", async () => {
    const user = makeUser({ dailyMinutes: 120 });
    await dueProblem(user, "two-sum");
    await dueProblem(user, "contains-duplicate");
    selectList(["two-sum", "valid-anagram"]);

    const data = await getToday(user, 180);
    expect(data.focusList).toEqual({ id: "acme", name: "Acme", total: 2, remaining: 1 });
    expect(data.items.map((i) => [i.slug, i.kind])).toEqual([["two-sum", "resolve"], ["valid-anagram", "new"]]);
    expect(data.deferred).toBe(0);
    const cards = await getSession(user, { extraMinutes: 600 });
    expect(cards.map((c) => c.slug)).toEqual(["two-sum"]);
  });

  it("does not refill an empty active list from the catalog or library", async () => {
    const user = makeUser();
    await dueProblem(user, "two-sum");
    selectList([]);
    const data = await getToday(user, 600);
    expect(data.items).toEqual([]);
    expect(data.deferred).toBe(0);
    expect(data.focusList).toMatchObject({ total: 0, remaining: 0 });
  });

  it("keeps a fully solved list focused without adding unrelated new questions", async () => {
    const user = makeUser();
    await logSolve(user, { slug: "two-sum", grade: 4, minutes: 5 });
    selectList(["two-sum"]);
    const data = await getToday(user, 600);
    expect(data.items).toEqual([]);
    expect(data.focusList?.remaining).toBe(0);
  });

  it("does not fall back when the only unsolved list questions require premium", async () => {
    const user = makeUser();
    selectList(["meeting-rooms"]);
    const data = await getToday(user);
    expect(data.items).toEqual([]);
    expect(data.focusList?.remaining).toBe(1);
  });

  it("updates both new questions and reviews when switching lists, and restores general practice when disabled", async () => {
    const user = makeUser({ dailyMinutes: 120 });
    await dueProblem(user, "two-sum");
    await dueProblem(user, "contains-duplicate");
    selectList(["two-sum", "valid-anagram"]);
    expect((await getToday(user)).items.map((i) => i.slug)).toEqual(["two-sum", "valid-anagram"]);

    selectList(["contains-duplicate", "valid-parentheses"], "other");
    const switched = await getToday(user);
    expect(switched.focusList?.id).toBe("other");
    expect(switched.items.map((i) => i.slug)).toEqual(["contains-duplicate", "valid-parentheses"]);

    state.studyLists.get("other")!.focus = false;
    const general = await getToday(user);
    expect(general.focusList).toBeNull();
    expect(general.items.filter((i) => i.kind !== "new").map((i) => i.slug)).toEqual(expect.arrayContaining(["two-sum", "contains-duplicate"]));
    expect(general.items.some((i) => i.kind === "new")).toBe(true);
  });

  it("keeps early taper reviews and deferred counts inside the active list", async () => {
    const user = makeUser({ dailyMinutes: 15, interviewDate: "2026-12-28" });
    const inside = await dueProblem(user, "two-sum");
    const outside = await dueProblem(user, "contains-duplicate");
    inside.nextReviewDate = outside.nextReviewDate = new Date("2026-12-27T00:00:00Z");
    selectList(["two-sum"]);
    const taper = await getToday(user);
    expect(taper.items.map((i) => i.slug)).toEqual(["two-sum"]);
    expect(taper.upcoming.find((d) => d.day === "2026-12-27")?.count).toBe(1);

    inside.nextReviewDate = outside.nextReviewDate = new Date("2026-12-24T00:00:00Z");
    const noBudget = await getToday({ ...user, dailyMinutes: 0 });
    expect(noBudget.items).toEqual([]);
    expect(noBudget.deferred).toBe(1);
  });

  it("scopes completed work, unrated solves, and study minutes without deleting history", async () => {
    const user = makeUser();
    for (const [submissionId, slug] of [["1", "two-sum"], ["2", "contains-duplicate"]]) {
      await captureSolve(user, { submissionId, slug, language: "python3", code: "pass", failedAttempts: 0, minutes: 15, solvedAt: "2026-12-25T12:00:00Z" });
    }
    selectList(["two-sum"]);
    const data = await getToday(user);
    expect(data.done.map((i) => i.slug)).toEqual(["two-sum"]);
    expect(data.toRate.map((i) => i.slug)).toEqual(["two-sum"]);
    expect(data.spentMinutes).toBe(15);
    expect(await loadTracked(user)).toHaveLength(2);
  });

  it("ignores another user's active list", async () => {
    const user = makeUser();
    selectList([], "other", "user_2");
    const data = await getToday(user);
    expect(data.focusList).toBeNull();
    expect(data.items.some((i) => i.kind === "new")).toBe(true);
  });
});


describe("coding-only scheduling", () => {
  it("ignores historical recall grades and dates", async () => {
    const { submissionMemoryData } = await import("./memory");
    const user = { timezone: "UTC", desiredRetention: 0.9 };
    const solve = { reviewedAt: new Date("2026-12-01"), grade: 3, kind: "solve" };
    const baseline = submissionMemoryData([solve], user);
    for (const grade of [1, 4]) {
      expect(submissionMemoryData([solve, { reviewedAt: new Date("2026-12-20"), grade, kind: "recall" }], user)).toEqual(baseline);
    }
  });
  it("rejects recall as a completed review", async () => {
    const { reviewSchema } = await import("@/lib/validations/practice");
    expect(reviewSchema.safeParse({ submissionId: "test", kind: "recall", grade: 4 }).success).toBe(false);
  });
});
