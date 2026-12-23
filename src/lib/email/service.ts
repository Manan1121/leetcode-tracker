/** Gathers what each email needs, sends it through Resend and records the result. */
import type { User } from "@prisma/client";
import { Resend } from "resend";
import { dayKey } from "@/lib/core/dates";
import { readiness } from "@/lib/core/patterns";
import { prisma } from "@/server/db";
import { getToday, loadTracked, toTracked } from "@/server/today";
import { dailyEmail, resetEmail, weakestPattern, weeklyEmail, type Email } from "./content";

export type SendResult = "sent" | "failed" | "skipped";

const WEEK_MS = 7 * 86_400_000;

const appUrl = () => process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || "http://localhost:3000";

// Created on first use: the constructor throws without a key, which must not break imports.
let client: Resend | undefined;

async function deliver(user: User, type: "review_reminder" | "weekly_summary" | "password_reset", email: Email): Promise<SendResult> {
  let emailId: string | undefined;
  let failure: string | undefined;
  try {
    const key = process.env.RESEND_API_KEY;
    if (!key) throw new Error("RESEND_API_KEY is not set");
    client ??= new Resend(key);
    const { data, error } = await client.emails.send({
      from: process.env.EMAIL_FROM || "onboarding@resend.dev",
      to: user.email,
      ...email,
    });
    failure = error?.message;
    emailId = data?.id;
  } catch (error) {
    failure = error instanceof Error ? error.message : "Unknown error";
  }
  if (failure) console.error(`Sending ${type} to user ${user.id} failed: ${failure}`);

  // A logging problem must not turn a delivered email into a "failed" one and send it twice.
  try {
    await prisma.emailLog.create({
      data: {
        userId: user.id,
        type,
        status: failure ? "failed" : "sent",
        metadata: failure ? { error: failure } : { subject: email.subject, emailId: emailId ?? null },
      },
    });
  } catch (error) {
    console.error(`Couldn't log ${type} for user ${user.id}:`, error);
  }
  return failure ? "failed" : "sent";
}

export const emailEnabled = () => !!process.env.RESEND_API_KEY;

export const sendPasswordReset = (user: User, token: string) => deliver(user, "password_reset", resetEmail({ appUrl: appUrl(), token }));

/** Skipped when there is nothing to do today. */
export async function sendDailyReminder(user: User): Promise<SendResult> {
  const { items, daysLeft } = await getToday(user);
  if (items.length === 0) return "skipped";
  return deliver(user, "review_reminder", dailyEmail({ name: user.name, appUrl: appUrl(), daysLeft, items }));
}

/** Skipped for someone who hasn't tracked a problem yet. */
export async function sendWeeklySummary(user: User): Promise<SendResult> {
  const rows = await loadTracked(user);
  if (rows.length === 0) return "skipped";

  const now = Date.now();
  const week = rows.flatMap((s) => s.reviews).filter((r) => r.reviewedAt.getTime() > now - WEEK_MS);
  const solves = week.filter((r) => r.kind === "solve").length;
  // Judged as of today, not the interview date.
  const patterns = readiness(rows.map((s) => toTracked(s, user.timezone)), dayKey(new Date(now), user.timezone));

  return deliver(
    user,
    "weekly_summary",
    weeklyEmail({
      name: user.name,
      appUrl: appUrl(),
      solves,
      reviews: week.length - solves,
      solid: patterns.filter((p) => p.status === "solid").map((p) => p.name),
      weakest: weakestPattern(patterns),
    })
  );
}
