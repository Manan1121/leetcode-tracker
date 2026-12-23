/** Builds the subject and HTML of each email. Pure: no database, no network. */
import { plural } from "@/lib/client";
import type { PatternReadiness } from "@/lib/core/patterns";

export interface Email {
  subject: string;
  html: string;
}

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ENTITIES[c]);

const INK = "#111111";
const SOFT = "#62625c";
const LINE = "#dfdfda";
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

function layout({ heading, body, action, appUrl, footer }: { heading: string; body: string; action: { label: string; path: string }; appUrl: string; footer?: string }) {
  const base = appUrl.replace(/\/+$/, "");
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f5f2;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f2;">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ${LINE};border-radius:8px;font-family:${FONT};color:${INK};text-align:left;">
<tr><td style="padding:28px 24px;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;">${escapeHtml(heading)}</h1>
${body}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px;"><tr>
<td style="background:#111111;border-radius:6px;"><a href="${escapeHtml(base + action.path)}" style="display:inline-block;padding:12px 22px;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;">${escapeHtml(action.label)}</a></td>
</tr></table>
<p style="margin:28px 0 0;font-size:13px;color:${SOFT};">${footer ? escapeHtml(footer) : `<a href="${escapeHtml(`${base}/settings`)}" style="color:${SOFT};">Change or turn off these emails</a>`}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

const paragraph = (text: string) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.5;">${escapeHtml(text)}</p>`;

function rows(items: { title: string; detail: string; value: string }[]) {
  const cell = `padding:10px 0;border-top:1px solid ${LINE};font-size:15px;vertical-align:top;`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">${items
    .map(
      (item) =>
        `<tr><td style="${cell}">${escapeHtml(item.title)}${
          item.detail ? `<br><span style="font-size:13px;color:${SOFT};">${escapeHtml(item.detail)}</span>` : ""
        }</td><td align="right" style="${cell}padding-left:12px;white-space:nowrap;">${escapeHtml(item.value)}</td></tr>`
    )
    .join("")}</table>`;
}

const KINDS = { recall: "Recall", resolve: "Re-solve", new: "New problem" } as const;

export interface DailyInput {
  name: string | null;
  appUrl: string;
  daysLeft: number | null;
  items: { title: string; kind: keyof typeof KINDS; minutes: number }[];
}

export function dailyEmail({ name, appUrl, daysLeft, items }: DailyInput): Email {
  const minutes = items.reduce((sum, item) => sum + item.minutes, 0);
  const countdown =
    daysLeft === null ? "" : daysLeft === 0 ? "Your interview is today. Good luck." : `${plural(daysLeft, "day")} to your interview.`;
  const summary = `${plural(items.length, "problem")}, about ${plural(minutes, "minute")}.`;
  return {
    subject: `Today's plan: ${plural(minutes, "minute")}`,
    html: layout({
      appUrl,
      heading: `${plural(minutes, "minute")} to do today`,
      body:
        paragraph(name ? `Hi ${name},` : "Hi,") +
        paragraph(countdown ? `${summary} ${countdown}` : summary) +
        rows(items.map((item) => ({ title: item.title, detail: KINDS[item.kind], value: `${item.minutes} min` }))),
      action: { label: "Open today's plan", path: "/today" },
    }),
  };
}

type Standing = Pick<PatternReadiness, "name" | "status" | "solved" | "secure" | "strength">;

/** The started pattern that is furthest from solid, else the first one not started. */
export function weakestPattern<T extends Standing>(patterns: T[]): T | null {
  const started = patterns.filter((p) => p.status === "shaky").sort((a, b) => a.secure - b.secure || a.strength - b.strength);
  return started[0] ?? patterns.find((p) => p.status === "untouched") ?? null;
}

export interface WeeklyInput {
  name: string | null;
  appUrl: string;
  /** Problems solved for the first time in the last 7 days */
  solves: number;
  /** Everything else practiced: recalls, re-solves and mocks */
  reviews: number;
  solid: string[];
  weakest: Standing | null;
}

export function weeklyEmail({ name, appUrl, solves, reviews, solid, weakest }: WeeklyInput): Email {
  const activity = `${plural(solves, "new solve")} and ${plural(reviews, "review")}`;
  const weak = !weakest
    ? "Every pattern is solid."
    : weakest.status === "untouched"
      ? `${weakest.name} is not started yet.`
      : `${weakest.name} is the weakest: ${weakest.secure} of ${plural(weakest.solved, "problem")} secure.`;
  return {
    subject: `Your week: ${activity}`,
    html: layout({
      appUrl,
      heading: "Your week in practice",
      body:
        paragraph(name ? `Hi ${name},` : "Hi,") +
        paragraph(`In the last 7 days: ${activity}.`) +
        paragraph(solid.length ? `Solid now: ${solid.join(", ")}.` : "No pattern is solid yet. It takes 3 problems you can still recall.") +
        paragraph(weak),
      action: { label: "See your progress", path: "/progress" },
    }),
  };
}

export function resetEmail({ appUrl, token }: { appUrl: string; token: string }): Email {
  return {
    subject: "Choose a new password",
    html: layout({
      appUrl,
      heading: "Choose a new password",
      body: paragraph("Someone asked to reset the password for this email on LeetCode Tracker. The link works once, for the next hour."),
      action: { label: "Choose a new password", path: `/reset?token=${encodeURIComponent(token)}` },
      footer: "If it wasn't you, ignore this email. Your password stays the same.",
    }),
  };
}
