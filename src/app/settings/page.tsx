import type { Metadata } from "next";
import { SettingsForm } from "@/components/settings/settings-form";
import { dayKey } from "@/lib/core/dates";
import { prisma } from "@/server/db";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  // Formatted here, in the user's zone, so server and browser can't disagree.
  const time = new Intl.DateTimeFormat("en-US", { timeZone: user.timezone, dateStyle: "medium", timeStyle: "short" });
  const lastSynced = user.lastSyncedAt && time.format(user.lastSyncedAt);
  const connections = await prisma.extensionConnection.findMany({
    where: { userId: user.id, browser: { not: null } },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="space-y-8">
      <h1>Settings</h1>
      <SettingsForm
        today={dayKey(new Date(), user.timezone)}
        lastSynced={lastSynced}
        connections={connections.map((c) => ({ id: c.id, browser: c.browser!, lastUsed: time.format(c.lastUsedAt ?? c.createdAt) }))}
        hourly={process.env.REMINDER_SCHEDULE === "hourly"}
        settings={{
          name: user.name,
          email: user.email,
          hasPassword: !!user.password,
          interviewDate: user.interviewDate,
          dailyMinutes: user.dailyMinutes,
          desiredRetention: user.desiredRetention,
          leetcodeUsername: user.leetcodeUsername,
          timezone: user.timezone,
          reviewHour: user.reviewHour,
          emailNotifications: user.emailNotifications,
          weeklySummary: user.weeklySummary,
        }}
      />
    </div>
  );
}
