import { describe, expect, it } from "vitest";
import { GUIDES } from "@/data/pattern-guides";
import { PROMPTS } from "@/data/pattern-prompts";
import { parseEntries } from "./lists";
import { catalogBySlug, PATTERNS, pickFromList } from "./patterns";
import { makeRound } from "./spot";

describe("parseEntries", () => {
  it("reads links, numbers and titles, once each", () => {
    const text = `https://leetcode.com/problems/word-break/description/?x=1
1. Two Sum
#42
 1
- Meeting Rooms II
Kth Smallest Element in a BST`;
    expect(parseEntries(text)).toEqual([
      { slug: "word-break" }, { number: 1 }, { number: 42 }, { slug: "meeting-rooms-ii" }, { slug: "kth-smallest-element-in-a-bst" },
    ]);
  });
  it("keeps titles that start with a digit", () => {
    expect(parseEntries("3Sum\n3Sum Closest\nBest Time to Buy and Sell Stock")).toEqual([
      { slug: "3sum" }, { slug: "3sum-closest" }, { slug: "best-time-to-buy-and-sell-stock" },
    ]);
  });
  it("doesn't mistake a title for a number, or split one in two", () => {
    expect(parseEntries("01 Matrix\n132 Pattern\n#1 Two Sum\nPow(x, n), Word Break")).toEqual([
      { slug: "01-matrix" }, { slug: "132-pattern" }, { number: 1 }, { slug: "powx-n" }, { slug: "word-break" },
    ]);
  });
  it("accepts numbers separated by commas and ignores blanks", () => {
    expect(parseEntries("1, 2,\n\n 3;4 ,")).toEqual([{ number: 1 }, { number: 2 }, { number: 3 }, { number: 4 }]);
    expect(parseEntries(" \n--- ")).toEqual([]);
  });
});

describe("spot the pattern", () => {
  it("has a guide for every pattern and a real problem behind every prompt", () => {
    for (const { id } of PATTERNS) expect(GUIDES[id].template).toBeTruthy();
    for (const p of PROMPTS) {
      const problem = catalogBySlug(p.slug);
      expect(problem, p.slug).toBeDefined();
      expect(p.also ?? []).not.toContain(problem!.pattern);
    }
  });
  it("never offers another pattern that would also work", () => {
    for (let i = 0; i < 40; i++) {
      for (const q of makeRound(10, [])) {
        expect(new Set(q.options).size).toBe(4);
        expect(q.options).toContain(q.answer);
        for (const also of q.prompt.also ?? []) expect(q.options, q.prompt.slug).not.toContain(also);
      }
    }
  });
  it("brings back missed prompts, for up to half a round", () => {
    const missed = PROMPTS.slice(0, 8).map((p) => p.slug);
    const round = makeRound(10, missed);
    expect(round).toHaveLength(10);
    expect(round.filter((q) => missed.includes(q.prompt.slug))).toHaveLength(5);
  });
});

describe("pickFromList", () => {
  it("skips tracked and premium problems and says which list it came from", () => {
    const problems = ["two-sum", "word-break", "meeting-rooms"].map((s) => catalogBySlug(s)!);
    const tracked = [{ slug: "two-sum", pattern: "arrays-hashing" as const, stability: 5, lastDay: "2026-12-20", difficulty: 1 }];
    const picks = pickFromList({ name: "Acme", problems }, tracked as never, "2026-12-22", 5);
    expect(picks.map((p) => p.problem.slug)).toEqual(["word-break"]);
    expect(picks[0].why).toBe("From your list Acme");
  });
});
