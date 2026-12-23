import type { User } from "@prisma/client";
import { dayKey } from "@/lib/core/dates";
import { recallOn } from "@/lib/core/memory";
import { CATALOG, readiness, type PatternId } from "@/lib/core/patterns";
import { loadTracked, toTracked } from "./today";

export async function getPatterns(user: User) {
  const today = dayKey(new Date(), user.timezone);
  const tracked = (await loadTracked(user)).map((s) => toTracked(s, user.timezone));
  const interviewDate = user.interviewDate && user.interviewDate >= today ? user.interviewDate : null;
  return { interviewDate, patterns: readiness(tracked, interviewDate ?? today) };
}

const NEXT_SHOWN = 4;

export async function getPattern(user: User, id: PatternId) {
  const today = dayKey(new Date(), user.timezone);
  const rows = await loadTracked(user);
  const interviewDate = user.interviewDate && user.interviewDate >= today ? user.interviewDate : null;
  const tracked = rows.map((s) => toTracked(s, user.timezone));
  const solved = new Set(tracked.map((t) => t.slug));

  return {
    interviewDate,
    readiness: readiness(tracked, interviewDate ?? today).find((p) => p.id === id)!,
    problems: rows
      .map((s, i) => ({ title: s.problem.title, slug: s.problem.titleSlug, difficulty: s.problem.difficulty, pattern: tracked[i].pattern, recall: recallOn(tracked[i], today) }))
      .filter((p) => p.pattern === id)
      .sort((a, b) => a.recall - b.recall),
    next: CATALOG.filter((p) => p.pattern === id && !p.paidOnly && !solved.has(p.slug))
      .sort((a, b) => Number(b.core) - Number(a.core) || a.difficulty - b.difficulty)
      .slice(0, NEXT_SHOWN)
      .map(({ slug, title, difficulty }) => ({ slug, title, difficulty })),
  };
}
