/** Decides when the cron run should email someone. Pure, so it can be tested. */
import { dayKey, hourIn, weekday } from "@/lib/core/dates";

export interface ScheduleInput {
  now: Date;
  timezone: string;
  reviewHour: number;
  /**
   * True only when the cron runs every hour. A once-a-day cron gets a single
   * chance, so checking the hour there could skip someone for good.
   */
  hourly: boolean;
}

const hourReached = ({ now, timezone, reviewHour, hourly }: ScheduleInput) => !hourly || hourIn(now, timezone) >= reviewHour;

export function isDailyDue(input: ScheduleInput & { enabled: boolean; lastReminderOn: string | null }): boolean {
  return input.enabled && input.lastReminderOn !== dayKey(input.now, input.timezone) && hourReached(input);
}

export function isWeeklyDue(input: ScheduleInput & { enabled: boolean; lastWeeklyOn: string | null }): boolean {
  const today = dayKey(input.now, input.timezone);
  return input.enabled && weekday(today) === 1 && input.lastWeeklyOn !== today && hourReached(input);
}

/** The cron endpoint is closed in production unless a secret is configured. */
export function isAuthorized(header: string | null, secret: string | undefined, production: boolean): boolean {
  if (!secret) return !production;
  return header === `Bearer ${secret}`;
}
