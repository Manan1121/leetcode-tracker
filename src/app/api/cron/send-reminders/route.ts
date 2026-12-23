import { NextResponse } from "next/server";
import type { User } from "@prisma/client";
import { dayKey } from "@/lib/core/dates";
import { isAuthorized, isDailyDue, isWeeklyDue } from "@/lib/email/schedule";
import { sendDailyReminder, sendWeeklySummary } from "@/lib/email/service";
import { prisma } from "@/server/db";
import { syncLeetCode } from "@/server/sync";

export const maxDuration = 60;
const CONCURRENCY = 5;

async function run(request: Request) {
  const production = process.env.NODE_ENV === "production";
  if (!isAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET, production)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const hourly = process.env.REMINDER_SCHEDULE === "hourly";
  const counts = { users: 0, synced: 0, syncFailed: 0, dailySent: 0, dailyFailed: 0, weeklySent: 0, weeklyFailed: 0, errors: 0 };

  // One broken account or step is counted and skipped; everyone else still gets theirs.
  const attempt = async (user: User, step: string, task: () => Promise<void>, failure: "syncFailed" | "errors" = "errors") => {
    try {
      await task();
    } catch (error) {
      counts[failure]++;
      console.error(`Cron ${step} failed for user ${user.id}:`, error);
    }
  };

  const processUser = async (user: User) => {
    counts.users++;

    if (user.leetcodeUsername) {
      await attempt(
        user,
        "sync",
        async () => {
          await syncLeetCode(user);
          counts.synced++;
        },
        "syncFailed"
      );
    }

    const now = new Date();
    const today = dayKey(now, user.timezone);
    const schedule = { now, timezone: user.timezone, reviewHour: user.reviewHour, hourly };

    if (isDailyDue({ ...schedule, enabled: user.emailNotifications, lastReminderOn: user.lastReminderOn })) {
      await attempt(user, "daily reminder", async () => {
        const result = await sendDailyReminder(user);
        if (result === "failed") counts.dailyFailed++;
        if (result !== "sent") return;
        counts.dailySent++;
        await prisma.user.update({ where: { id: user.id }, data: { lastReminderOn: today } });
      });
    }

    if (isWeeklyDue({ ...schedule, enabled: user.weeklySummary, lastWeeklyOn: user.lastWeeklyOn })) {
      await attempt(user, "weekly summary", async () => {
        const result = await sendWeeklySummary(user);
        if (result === "failed") counts.weeklyFailed++;
        if (result !== "sent") return;
        counts.weeklySent++;
        await prisma.user.update({ where: { id: user.id }, data: { lastWeeklyOn: today } });
      });
    }
  };

  const users = await prisma.user.findMany({
    where: {
      OR: [{ emailNotifications: true }, { weeklySummary: true }, { leetcodeUsername: { not: null } }],
    },
  });

  let next = 0;
  const workers = Array.from({ length: Math.min(CONCURRENCY, users.length) }, async () => {
    while (next < users.length) {
      const user = users[next++];
      await processUser(user);
    }
  });
  await Promise.allSettled(workers);

  return NextResponse.json(counts);
}

// Vercel Cron calls GET; POST is for other schedulers.
export const GET = run;
export const POST = run;
