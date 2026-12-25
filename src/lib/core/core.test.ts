import { describe, expect, it } from "vitest";
import { addDays, dayKey, diffDays, formatDay, hourIn, relativeDay, weekday } from "./dates";
import { previewIntervals, recallOn, replay, suggestGrade, type Grade } from "./memory";
import { CATALOG, PATTERNS, patternOf, pickNew, readiness, type TrackedProblem } from "./patterns";
import { buildPlan, phaseFor, reviewKind, type ReviewCandidate } from "./plan";

const T = "2026-12-22";

describe("dates", () => {
  it("uses the person's local day, not UTC", () => {
    const lateEvening = new Date("2026-12-23T03:30:00Z");
    expect(dayKey(lateEvening, "America/New_York")).toBe("2026-12-22");
    expect(dayKey(lateEvening, "Asia/Kolkata")).toBe("2026-12-23");
    expect(hourIn(lateEvening, "America/New_York")).toBe(22);
  });
  it("does arithmetic across months and DST", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(diffDays("2026-03-07", "2026-03-09")).toBe(2);
    expect(weekday("2026-12-22")).toBe(2);
  });
  it("labels the day it was given", () => {
    expect(formatDay(T)).toBe("Dec 22");
    expect(relativeDay("2026-12-23", T)).toBe("tomorrow");
    expect(relativeDay("2026-12-20", T)).toBe("2 days ago");
  });
});

describe("memory", () => {
  const always = (grade: Grade, n: number) => {
    const events = [{ day: "2026-01-01", grade }];
    const gaps: number[] = [];
    for (let i = 0; i < n; i++) {
      const m = replay(events, 0.9)!;
      gaps.push(m.interval);
      events.push({ day: m.dueDay, grade });
    }
    return gaps;
  };
  it("grows intervals when reviews go well (the old scheduler reset them)", () => {
    const gaps = always(3, 5);
    gaps.slice(1).forEach((gap, i) => expect(gap).toBeGreaterThan(gaps[i]));
  });
  it("shortens the interval after forgetting", () => {
    const good = [{ day: "2026-01-01", grade: 3 as Grade }, { day: "2026-01-04", grade: 3 as Grade }];
    const before = replay(good, 0.9)!;
    const after = replay([...good, { day: before.dueDay, grade: 1 }], 0.9)!;
    expect(after.interval).toBeLessThan(before.interval);
    expect(after.lapses).toBe(1);
  });
  it("orders the four grades", () => {
    const p = previewIntervals([{ day: "2026-12-10", grade: 3 }], T, 0.9);
    expect(p[1]).toBeLessThanOrEqual(p[2]);
    expect(p[2]).toBeLessThanOrEqual(p[3]);
    expect(p[3]).toBeLessThan(p[4]);
  });
  it("reviews sooner when aiming to remember more", () => {
    const events = [{ day: "2026-01-01", grade: 3 as Grade }, { day: "2026-01-04", grade: 3 as Grade }];
    expect(replay(events, 0.95)!.interval).toBeLessThan(replay(events, 0.8)!.interval);
  });
  it("predicts 90% recall once stability days have passed", () => {
    expect(recallOn({ stability: 10, lastDay: T }, addDays(T, 10))).toBeCloseTo(0.9, 5);
    expect(recallOn({ stability: 10, lastDay: T }, T)).toBe(1);
  });
  it("does not depend on event order", () => {
    const a = { day: "2026-01-01", grade: 3 as Grade }, b = { day: "2026-01-05", grade: 2 as Grade };
    expect(replay([b, a], 0.9)).toEqual(replay([a, b], 0.9));
    expect(replay([], 0.9)).toBeNull();
  });
  it("suggests a grade from solve time", () => {
    expect(suggestGrade(8, 2, 0)).toBe(4);
    expect(suggestGrade(20, 2, 0)).toBe(3);
    expect(suggestGrade(35, 2, 0)).toBe(2);
    expect(suggestGrade(60, 2, 0)).toBe(1);
  });
});

const tracked = (slug: string, over: Partial<TrackedProblem> = {}): TrackedProblem => ({
  slug, pattern: patternOf(slug, []), stability: 30, lastDay: T, ...over,
});

describe("patterns", () => {
  it("has a complete catalogue", () => {
    expect(CATALOG).toHaveLength(150);
    expect(CATALOG.filter((p) => p.core)).toHaveLength(75);
    expect(new Set(CATALOG.map((p) => p.pattern)).size).toBe(PATTERNS.length);
  });
  it("needs three secure problems to call a pattern solid", () => {
    const of = (list: TrackedProblem[]) => readiness(list, T).find((r) => r.id === "arrays-hashing")!.status;
    expect(of([])).toBe("untouched");
    expect(of([tracked("two-sum"), tracked("valid-anagram")])).toBe("shaky");
    const three = [tracked("two-sum"), tracked("valid-anagram"), tracked("group-anagrams")];
    expect(of(three)).toBe("solid");
    expect(of([...three.slice(0, 2), tracked("group-anagrams", { stability: 2 })])).toBe("shaky");
  });
  it("starts with fundamentals, then spreads across patterns", () => {
    const picks = pickNew([], T, 8);
    expect(picks[0].problem.pattern).toBe("arrays-hashing");
    const niche = ["advanced-graphs", "bit-manipulation", "math-geometry"];
    expect(picks.some((p) => niche.includes(p.problem.pattern!))).toBe(false);
    expect(new Set(picks.map((p) => p.problem.pattern)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(picks.map((p) => p.problem.slug)).size).toBe(8);
  });
  it("never suggests a solved or premium problem, and stops when finished", () => {
    const picks = pickNew([tracked("two-sum")], T, 500);
    expect(picks.some((p) => p.problem.slug === "two-sum" || p.problem.paidOnly)).toBe(false);
    expect(picks).toHaveLength(150 - 7 - 1);
  });
  it("maps outside problems by topic", () => {
    expect(patternOf("some-new-problem", ["Array", "Sliding Window"])).toBe("sliding-window");
    expect(patternOf("unknown", ["Concurrency"])).toBeNull();
  });
});

describe("plan", () => {
  const review = (id: string, over: Partial<ReviewCandidate> = {}): ReviewCandidate => ({
    id, difficulty: 2, stability: 5, lastDay: addDays(T, -6), dueDay: T, lastGrade: 3, lastCodedDay: addDays(T, -6), ...over,
  });
  const base = { today: T, phase: "learn" as const, dailyMinutes: 45, spentMinutes: 0, spentOnNew: 0, reviews: [] as ReviewCandidate[], newPicks: pickNew([], T, 6) };

  it("changes phase as the interview approaches", () => {
    expect(phaseFor(T, null)).toBe("learn");
    expect(phaseFor(T, addDays(T, 40))).toBe("learn");
    expect(phaseFor(T, addDays(T, 14))).toBe("consolidate");
    expect(phaseFor(T, addDays(T, 7))).toBe("taper");
    expect(phaseFor(T, addDays(T, -1))).toBe("learn");
  });
  it("mixes reviews with new problems and stays near budget", () => {
    const plan = buildPlan({ ...base, reviews: [review("a"), review("b")] });
    expect(plan.items.filter((i) => i.type === "review")).toHaveLength(2);
    expect(plan.items.some((i) => i.type === "new")).toBe(true);
    expect(plan.minutes).toBeLessThanOrEqual(45 * 1.15);
  });
  it("defers a backlog instead of overflowing, keeping the most forgotten", () => {
    const backlog = Array.from({ length: 40 }, (_, i) => review(`r${i}`, { lastDay: addDays(T, -6 - i), lastCodedDay: addDays(T, -6) }));
    const plan = buildPlan({ ...base, phase: "consolidate", reviews: backlog });
    const ids = plan.items.flatMap((i) => (i.type === "review" ? [i.id] : []));
    expect(ids).toContain("r39");
    expect(ids).not.toContain("r0");
    expect(ids.length + plan.deferred).toBe(40);
  });
  it("never lets new problems crowd out a backlog, or a daily re-solve crowd out new ones", () => {
    const forgotten = Array.from({ length: 13 }, (_, i) => review(`r${i}`, { lastGrade: 1 }));
    expect(buildPlan({ ...base, reviews: forgotten }).items.some((i) => i.kind === "resolve")).toBe(true);
    const mixed = buildPlan({ ...base, reviews: forgotten.slice(0, 1) });
    expect(mixed.items.map((i) => i.kind)).toEqual(expect.arrayContaining(["resolve", "new"]));
  });
  it("does not postpone a long re-solve forever on a small budget", () => {
    const hard = review("hard", { difficulty: 3, lastGrade: 1, lastDay: addDays(T, -40) });
    const plan = buildPlan({ ...base, dailyMinutes: 30, reviews: [hard, review("b")] });
    expect(plan.items.some((i) => i.type === "review" && i.id === "hard")).toBe(true);
  });
  it("adds nothing new in the final week and tops up with the weakest memories", () => {
    const plan = buildPlan({ ...base, phase: "taper", reviews: [review("later", { dueDay: addDays(T, 9) })] });
    expect(plan.items).toEqual([expect.objectContaining({ id: "later", due: false })]);
  });
  it("shrinks as you work and stops at the budget", () => {
    expect(buildPlan({ ...base, reviews: [review("a")], spentMinutes: 45 }).items).toEqual([]);
    const later = buildPlan({ ...base, spentMinutes: 30, spentOnNew: 30, reviews: [review("a")] });
    expect(later.items.map((i) => i.kind)).toEqual(["recall", "new"].slice(0, later.items.length));
    expect(later.minutes).toBeLessThanOrEqual(15 * 1.15);
  });
  it("always offers something on a tiny budget", () => {
    expect(buildPlan({ ...base, dailyMinutes: 10 }).items).toHaveLength(1);
  });
  it("asks for code after a weak grade or a long gap", () => {
    expect(reviewKind(review("a"), T)).toBe("recall");
    expect(reviewKind(review("a", { lastGrade: 2 }), T)).toBe("resolve");
    expect(reviewKind(review("a", { lastCodedDay: addDays(T, -31) }), T)).toBe("resolve");
  });
});
