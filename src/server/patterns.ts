import type { User } from "@prisma/client";
import { dateToKey, dayKey, type DayKey } from "@/lib/core/dates";
import { recallOn } from "@/lib/core/memory";
import { CATALOG, isSecure, PATTERNS, pickNew, readiness, type PatternId } from "@/lib/core/patterns";
import { loadTracked, toTracked } from "./today";

export async function getPatterns(user: User) {
  const today = dayKey(new Date(), user.timezone);
  const tracked = (await loadTracked(user)).map((s) => toTracked(s, user.timezone));
  const interviewDate = user.interviewDate && user.interviewDate >= today ? user.interviewDate : null;
  const targetDay = interviewDate ?? today;
  const recommendedPattern = pickNew(tracked, targetDay, 1)[0]?.problem.pattern ?? null;
  return { interviewDate, patterns: readiness(tracked, targetDay), recommendedPattern };
}

export interface PatternProblemRow {
  id: number;
  slug: string;
  title: string;
  difficulty: number;
  core: boolean;
  paidOnly: boolean;
  solved: boolean;
  recall: number | null;
  secure: boolean;
  dueDay: DayKey | null;
}

export async function getPattern(user: User, id: PatternId) {
  const today = dayKey(new Date(), user.timezone);
  const rows = await loadTracked(user);
  const interviewDate = user.interviewDate && user.interviewDate >= today ? user.interviewDate : null;
  const targetDay = interviewDate ?? today;
  const tracked = rows.map((s) => toTracked(s, user.timezone));

  const solvedBySlug = new Map(
    rows.map((s, i) => [
      s.problem.titleSlug,
      {
        row: s,
        tracked: tracked[i],
        recall: recallOn(tracked[i], today),
        secure: isSecure(tracked[i], targetDay),
        dueDay: s.nextReviewDate ? dateToKey(s.nextReviewDate) : today,
      },
    ])
  );

  const catalogForPattern = CATALOG.filter((p) => p.pattern === id).sort(
    (a, b) => Number(b.core) - Number(a.core) || a.difficulty - b.difficulty || a.id - b.id
  );
  const catalogSlugs = new Set(catalogForPattern.map((p) => p.slug));

  const allProblems: PatternProblemRow[] = catalogForPattern.map((p) => {
    const mine = solvedBySlug.get(p.slug);
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      difficulty: p.difficulty,
      core: p.core,
      paidOnly: p.paidOnly,
      solved: !!mine,
      recall: mine ? mine.recall : null,
      secure: mine ? mine.secure : false,
      dueDay: mine ? mine.dueDay : null,
    };
  });

  // Include any extra LeetCode problems the user solved that mapped to this pattern outside the built-in catalog.
  for (const [slug, mine] of solvedBySlug) {
    if (mine.tracked.pattern === id && !catalogSlugs.has(slug)) {
      allProblems.push({
        id: mine.row.problem.id,
        slug,
        title: mine.row.problem.title,
        difficulty: mine.row.problem.difficulty,
        core: false,
        paidOnly: mine.row.problem.paidOnly,
        solved: true,
        recall: mine.recall,
        secure: mine.secure,
        dueDay: mine.dueDay,
      });
    }
  }

  const patternMeta = PATTERNS.find((p) => p.id === id)!;
  const allReadiness = readiness(tracked, targetDay);
  const prerequisites = patternMeta.after.map((afterId) => allReadiness.find((r) => r.id === afterId)!);

  return {
    today,
    interviewDate,
    readiness: allReadiness.find((p) => p.id === id)!,
    prerequisites,
    allProblems,
  };
}
