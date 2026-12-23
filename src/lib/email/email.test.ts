import { describe, expect, it } from "vitest";
import { dailyEmail, escapeHtml, weakestPattern, weeklyEmail } from "./content";
import { isAuthorized, isDailyDue, isWeeklyDue } from "./schedule";

const appUrl = "https://app.example.com/";

describe("escapeHtml", () => {
  it("escapes markup and quotes", () => {
    expect(escapeHtml(`<a href="x" title='y'>&`)).toBe("&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;");
  });
});

describe("dailyEmail", () => {
  const items = [
    { title: "Two Sum", kind: "recall" as const, minutes: 3 },
    { title: "<img src=x onerror=alert(1)>", kind: "new" as const, minutes: 28 },
  ];

  it("lists the plan with a total and one link to today", () => {
    const { subject, html } = dailyEmail({ name: "Sam", appUrl, daysLeft: 12, items });
    expect(subject).toBe("Today's plan: 31 minutes");
    expect(html).toContain("12 days to your interview.");
    expect(html).toContain("Two Sum");
    expect(html).toContain("Recall");
    expect(html).toContain("28 min");
    expect(html.match(/href="https:\/\/app\.example\.com\/today"/g)).toHaveLength(1);
  });

  it("escapes names and titles", () => {
    const { html } = dailyEmail({ name: "<script>x</script>", appUrl, daysLeft: null, items });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("interview");
  });
});

describe("weekly summary", () => {
  const pattern = { name: "Stack", status: "shaky" as const, solved: 2, secure: 1, strength: 1.5 };

  it("picks the started pattern furthest from solid", () => {
    const trees = { ...pattern, name: "Trees", secure: 0 };
    const untouched = { ...pattern, name: "Tries", status: "untouched" as const, solved: 0, secure: 0, strength: 0 };
    expect(weakestPattern([pattern, trees, untouched])?.name).toBe("Trees");
    expect(weakestPattern([untouched])?.name).toBe("Tries");
    expect(weakestPattern([{ ...pattern, status: "solid" as const }])).toBeNull();
  });

  it("reports activity, solid patterns and the weakest one", () => {
    const { subject, html } = weeklyEmail({ name: null, appUrl, solves: 1, reviews: 4, solid: ["Arrays & hashing"], weakest: pattern });
    expect(subject).toBe("Your week: 1 new solve and 4 reviews");
    expect(html).toContain("Arrays &amp; hashing");
    expect(html).toContain("Stack is the weakest: 1 of 2 problems secure.");
  });
});

describe("when to send", () => {
  // Monday 2026-12-21, 09:00 UTC
  const now = new Date("2026-12-21T09:00:00Z");
  const base = { now, timezone: "UTC", reviewHour: 18, hourly: false, enabled: true };

  it("ignores the chosen hour on a once-a-day cron", () => {
    expect(isDailyDue({ ...base, lastReminderOn: null })).toBe(true);
  });

  it("waits for the local hour on an hourly cron", () => {
    expect(isDailyDue({ ...base, hourly: true, lastReminderOn: null })).toBe(false);
    // 09:00 UTC is 18:00 in Tokyo
    expect(isDailyDue({ ...base, hourly: true, timezone: "Asia/Tokyo", lastReminderOn: null })).toBe(true);
  });

  it("sends at most once per local day, and only when switched on", () => {
    expect(isDailyDue({ ...base, lastReminderOn: "2026-12-21" })).toBe(false);
    expect(isDailyDue({ ...base, lastReminderOn: "2026-12-20" })).toBe(true);
    expect(isDailyDue({ ...base, enabled: false, lastReminderOn: null })).toBe(false);
  });

  it("sends the weekly summary on the local Monday only", () => {
    expect(isWeeklyDue({ ...base, lastWeeklyOn: "2026-12-14" })).toBe(true);
    expect(isWeeklyDue({ ...base, lastWeeklyOn: "2026-12-21" })).toBe(false);
    // Still Sunday in Honolulu
    expect(isWeeklyDue({ ...base, timezone: "Pacific/Honolulu", lastWeeklyOn: null })).toBe(false);
  });

  it("closes the endpoint in production without a secret", () => {
    expect(isAuthorized("Bearer undefined", undefined, true)).toBe(false);
    expect(isAuthorized(null, undefined, false)).toBe(true);
    expect(isAuthorized("Bearer s", "s", true)).toBe(true);
    expect(isAuthorized(null, "s", false)).toBe(false);
  });
});
