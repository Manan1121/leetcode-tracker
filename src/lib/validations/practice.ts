import { z } from "zod";
import { isTimeZone } from "@/lib/core/dates";
import { MISTAKE_IDS } from "@/lib/core/mistakes";

const grade = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)], { error: "Choose how it went." });
const minutes = z.number().int().min(0).max(600, "That's more than 10 hours. Check the time.").nullish();
const mistakes = z.array(z.enum(MISTAKE_IDS)).max(10).optional();
const notes = z.string().max(20_000, "Notes can be up to 20,000 characters.").nullish();
const solution = z.string().max(50_000, "Code can be up to 50,000 characters.").nullish();
const language = z.string().max(40).optional();
const slug = z.string().regex(/^[a-z0-9-]{1,120}$/, "Choose a problem from the list.");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => !Number.isNaN(Date.parse(v)), "Enter a real date.");

export const reviewSchema = z.object({ submissionId: z.string(), grade, kind: z.enum(["recall", "resolve", "mock"]), minutes, mistakes, notes });
export const rateSchema = z.object({ grade, minutes, mistakes });
export const solveSchema = z.object({ slug, grade, kind: z.enum(["solve", "mock"]).optional(), minutes, mistakes, notes, solution, language });
export const submissionSchema = z.object({ notes, solution, language });
export const bulkSubmissionsSchema = z.object({
  ids: z.array(z.string().min(1)).min(1, "Select at least one problem.").max(500),
  action: z.enum(["reset", "remove"]),
});
export const searchSchema = z.object({ q: z.string().trim().min(1, "Type a name or number.").max(100) });
export const settingsSchema = z
  .object({
    name: z.string().trim().max(80).nullable(),
    interviewDate: day.nullable(),
    dailyMinutes: z.number().int().min(10, "Plan at least 10 minutes a day.").max(480, "Plan at most 8 hours a day."),
    desiredRetention: z.number().min(0.75).max(0.97),
    leetcodeUsername: z.string().trim().regex(/^[\w-]{1,40}$/, "Enter just the username, not the profile link.").nullable(),
    timezone: z.string().refine(isTimeZone, "Choose a time zone from the list."),
    reviewHour: z.number().int().min(0).max(23),
    emailNotifications: z.boolean(),
    weeklySummary: z.boolean(),
  })
  .partial();
const listName = z.string().trim().min(1, "Give the list a name.").max(60, "Keep the name under 60 characters.");
export const createListSchema = z.object({ name: listName, text: z.string().max(50_000, "That's too much text. Paste just the problems.") });
export const updateListSchema = z.object({ name: listName, focus: z.boolean(), text: z.string().max(50_000), remove: slug }).partial();
export const connectSchema = z.object({ browser: z.string().trim().min(1).max(60) });
export const captureSchema = z.object({
  submissionId: z.string().regex(/^\d{1,20}$/),
  slug,
  language: z.string().max(40),
  code: solution,
  failedAttempts: z.number().int().min(0).max(1000),
  minutes,
  solvedAt: z.iso.datetime(),
  /** Set when it was rated before it could be sent */
  grade: grade.optional(),
});
export const captureRateSchema = z.object({ grade });
export const mockSchema = z.object({
  minutes: z.number().int().min(1).max(600),
  results: z
    .array(z.object({ slug, title: z.string().max(200), outcome: z.enum(["solved", "partial", "unsolved"]), minutes: z.number().int().min(0).max(600) }))
    .min(1)
    .max(5),
});
