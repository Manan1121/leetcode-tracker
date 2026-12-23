import { diffDays, type DayKey } from "./dates";
import { recallOn, SOLVE_MINUTES } from "./memory";
import type { NewPick } from "./patterns";

export type Phase = "learn" | "consolidate" | "taper";
export type ItemKind = "recall" | "resolve" | "new";

export const RECALL_MINUTES = 3;
/** Each "add time" on Today adds this much. */
export const EXTRA_MINUTES = 30;
export const parseExtra = (value: string | undefined) => Math.min(6, Math.max(0, Math.floor(Number(value) || 0)));
const TAPER_DAYS = 7;
const CONSOLIDATE_DAYS = 21;
const NEW_SHARE: Record<Phase, number> = { learn: 0.6, consolidate: 0.3, taper: 0 };
/** A new problem takes longer than interview pace: you read and learn from it too. */
const NEW_FACTOR = 1.25;
/** Going slightly over budget beats refusing to start a problem. */
const OVERRUN = 1.15;
const RESOLVE_AFTER_DAYS = 30;

export function phaseFor(today: DayKey, interview: DayKey | null): Phase {
  if (!interview) return "learn";
  const left = diffDays(today, interview);
  if (left < 0) return "learn";
  if (left <= TAPER_DAYS) return "taper";
  return left <= CONSOLIDATE_DAYS ? "consolidate" : "learn";
}

export interface ReviewCandidate {
  id: string;
  difficulty: number;
  stability: number;
  lastDay: DayKey;
  dueDay: DayKey;
  lastGrade: number;
  /** Last day this was actually coded, not just recalled */
  lastCodedDay: DayKey;
}

export interface PlannedReview {
  type: "review";
  id: string;
  kind: "recall" | "resolve";
  minutes: number;
  recall: number;
  /** False when it fills spare time rather than being due */
  due: boolean;
}
export interface PlannedNew {
  type: "new";
  kind: "new";
  slug: string;
  minutes: number;
  why: string;
}
export type PlannedItem = PlannedReview | PlannedNew;

export interface Plan {
  items: PlannedItem[];
  minutes: number;
  /** Due reviews that did not fit today's budget */
  deferred: number;
}

export const newMinutes = (difficulty: number) => Math.round((SOLVE_MINUTES[difficulty] ?? 22) * NEW_FACTOR);

export function reviewKind(c: ReviewCandidate, today: DayKey): "recall" | "resolve" {
  return c.lastGrade <= 2 || diffDays(c.lastCodedDay, today) >= RESOLVE_AFTER_DAYS ? "resolve" : "recall";
}

export function buildPlan(input: {
  today: DayKey;
  phase: Phase;
  dailyMinutes: number;
  /** Already done today, so the plan shrinks as you work */
  spentMinutes: number;
  spentOnNew: number;
  reviews: ReviewCandidate[];
  newPicks: NewPick[];
}): Plan {
  const { today, phase, dailyMinutes } = input;
  const budget = Math.max(0, dailyMinutes - input.spentMinutes);

  const toReview = (c: ReviewCandidate, due: boolean): PlannedReview => {
    const kind = reviewKind(c, today);
    return {
      type: "review",
      id: c.id,
      kind,
      minutes: kind === "recall" ? RECALL_MINUTES : SOLVE_MINUTES[c.difficulty] ?? 22,
      recall: recallOn(c, today),
      due,
    };
  };
  const byRecall = (a: PlannedReview, b: PlannedReview) => a.recall - b.recall;
  const due = input.reviews.filter((c) => c.dueDay <= today).map((c) => toReview(c, true)).sort(byRecall);

  if (budget === 0) return { items: [], minutes: 0, deferred: due.length };

  let used = 0;
  const fits = (minutes: number) => used + minutes <= budget * OVERRUN;

  const news: PlannedNew[] = [];
  const reviews: PlannedReview[] = [];
  const addReview = (item: PlannedReview) => {
    reviews.push(item);
    used += item.minutes;
  };

  // 1. The most forgotten problem always gets a place, so new material can't crowd out reviews.
  if (due.length > 0 && (fits(due[0].minutes) || input.spentMinutes === 0)) addReview(due[0]);

  // 2. The phase's share of new material.
  const queue = [...input.newPicks];
  let onNew = input.spentOnNew;
  const nextNew = () => newMinutes(queue[0].problem.difficulty);
  const addNew = () => {
    const minutes = nextNew();
    const pick = queue.shift()!;
    news.push({ type: "new", kind: "new", slug: pick.problem.slug, minutes, why: pick.why });
    used += minutes;
    onNew += minutes;
  };
  while (queue.length > 0 && onNew + nextNew() <= dailyMinutes * NEW_SHARE[phase] * OVERRUN && fits(nextNew())) addNew();

  // Then every other due review that fits, closest to being forgotten first.
  for (const item of due) if (!reviews.includes(item) && fits(item.minutes)) addReview(item);
  const deferred = due.length - reviews.length;

  // 3. Spare time: more new problems, or in the final week, the shakiest memories.
  if (phase === "taper") {
    const early = input.reviews
      .filter((c) => c.dueDay > today && c.lastDay < today)
      .map((c) => toReview(c, false))
      .sort(byRecall);
    for (const item of early) {
      if (fits(item.minutes)) addReview(item);
    }
  } else {
    while (queue.length > 0 && fits(nextNew())) addNew();
  }

  // 4. A small budget should still produce something to do.
  if (reviews.length + news.length === 0 && input.spentMinutes === 0) {
    if (queue.length > 0 && phase !== "taper") addNew();
  }

  // Quick recalls warm up, then re-solves, then new material.
  const order = { recall: 0, resolve: 1 };
  reviews.sort((a, b) => order[a.kind] - order[b.kind] || a.recall - b.recall);
  return { items: [...reviews, ...news], minutes: used, deferred };
}
