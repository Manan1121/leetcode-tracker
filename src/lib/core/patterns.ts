import catalogJson from "@/data/catalog.json";
import { recallOn } from "./memory";
import type { DayKey } from "./dates";

export interface CatalogProblem {
  id: number;
  title: string;
  slug: string;
  difficulty: 1 | 2 | 3;
  pattern: PatternId;
  core: boolean;
  paidOnly: boolean;
  topics: string[];
}

/** In learning order. `after` patterns should have a couple of solves first. */
export const PATTERNS = [
  { id: "arrays-hashing", name: "Arrays & hashing", after: [] },
  { id: "two-pointers", name: "Two pointers", after: ["arrays-hashing"] },
  { id: "sliding-window", name: "Sliding window", after: ["two-pointers"] },
  { id: "stack", name: "Stack", after: ["arrays-hashing"] },
  { id: "binary-search", name: "Binary search", after: ["two-pointers"] },
  { id: "linked-list", name: "Linked list", after: ["two-pointers"] },
  { id: "trees", name: "Trees", after: ["linked-list"] },
  { id: "intervals", name: "Intervals", after: ["arrays-hashing"] },
  { id: "heap", name: "Heap", after: ["trees"] },
  { id: "backtracking", name: "Backtracking", after: ["trees"] },
  { id: "graphs", name: "Graphs", after: ["trees"] },
  { id: "dp-1d", name: "1-D dynamic programming", after: ["trees"] },
  { id: "greedy", name: "Greedy", after: ["arrays-hashing"] },
  { id: "tries", name: "Tries", after: ["trees"] },
  { id: "dp-2d", name: "2-D dynamic programming", after: ["dp-1d"] },
  { id: "bit-manipulation", name: "Bit manipulation", after: ["graphs"] },
  { id: "math-geometry", name: "Math & geometry", after: ["graphs"] },
  { id: "advanced-graphs", name: "Advanced graphs", after: ["graphs", "heap"] },
] as const;

export type PatternId = (typeof PATTERNS)[number]["id"];

export const CATALOG = catalogJson as CatalogProblem[];
const bySlug = new Map(CATALOG.map((p) => [p.slug, p]));
export const catalogBySlug = (slug: string) => bySlug.get(slug);
export const patternName = (id: PatternId) => PATTERNS.find((p) => p.id === id)!.name;

/** LeetCode topic tags → our patterns, most specific first. For problems outside the catalogue. */
const TOPIC_PATTERNS: [string, PatternId][] = [
  ["Trie", "tries"],
  ["Sliding Window", "sliding-window"],
  ["Backtracking", "backtracking"],
  ["Shortest Path", "advanced-graphs"],
  ["Minimum Spanning Tree", "advanced-graphs"],
  ["Linked List", "linked-list"],
  ["Tree", "trees"],
  ["Binary Tree", "trees"],
  ["Graph Theory", "graphs"],
  ["Graph", "graphs"],
  ["Union Find", "graphs"],
  ["Topological Sort", "graphs"],
  ["Heap (Priority Queue)", "heap"],
  ["Dynamic Programming", "dp-1d"],
  ["Binary Search", "binary-search"],
  ["Monotonic Stack", "stack"],
  ["Stack", "stack"],
  ["Two Pointers", "two-pointers"],
  ["Greedy", "greedy"],
  ["Bit Manipulation", "bit-manipulation"],
  ["Hash Table", "arrays-hashing"],
  ["Math", "math-geometry"],
  ["Array", "arrays-hashing"],
  ["String", "arrays-hashing"],
];

export function patternOf(slug: string, topics: string[]): PatternId | null {
  const known = bySlug.get(slug);
  if (known) return known.pattern;
  if (topics.includes("Dynamic Programming") && topics.includes("Matrix")) return "dp-2d";
  return TOPIC_PATTERNS.find(([topic]) => topics.includes(topic))?.[1] ?? null;
}

export interface TrackedProblem {
  slug: string;
  pattern: PatternId | null;
  stability: number;
  lastDay: DayKey;
}

export type PatternStatus = "solid" | "shaky" | "untouched";

export interface PatternReadiness {
  id: PatternId;
  name: string;
  status: PatternStatus;
  /** Problems tracked in this pattern */
  solved: number;
  /** Of those, how many are likely to be remembered on `day` */
  secure: number;
  catalogTotal: number;
  catalogSolved: number;
  /** Sum of recall probabilities: "how many problems' worth" you hold */
  strength: number;
}

export const SECURE_RECALL = 0.8;
export const SECURE_STABILITY = 7;
export const SOLID_COUNT = 3;

export function isSecure(problem: { stability: number; lastDay: DayKey }, day: DayKey) {
  return problem.stability >= SECURE_STABILITY && recallOn(problem, day) >= SECURE_RECALL;
}

export function readiness(tracked: TrackedProblem[], day: DayKey): PatternReadiness[] {
  return PATTERNS.map(({ id, name }) => {
    const mine = tracked.filter((p) => p.pattern === id);
    const catalog = CATALOG.filter((p) => p.pattern === id);
    const slugs = new Set(mine.map((p) => p.slug));
    const secure = mine.filter((p) => isSecure(p, day)).length;
    return {
      id,
      name,
      status: secure >= SOLID_COUNT ? "solid" : mine.length > 0 ? "shaky" : "untouched",
      solved: mine.length,
      secure,
      catalogTotal: catalog.length,
      catalogSolved: catalog.filter((p) => slugs.has(p.slug)).length,
      strength: mine.reduce((sum, p) => sum + recallOn(p, day), 0),
    };
  });
}

/** What the plan needs to know about a problem, whether or not it's in the catalogue. */
export type NewProblem = Pick<CatalogProblem, "id" | "title" | "slug" | "difficulty" | "paidOnly"> & { pattern: PatternId | null };

export interface NewPick {
  problem: NewProblem;
  why: string;
}

/** Unsolved problems in the order they should be learned: thinnest unlocked pattern first. */
export function pickNew(tracked: TrackedProblem[], day: DayKey, count: number, skip: ReadonlySet<string> = new Set()): NewPick[] {
  const known = new Set([...tracked.map((p) => p.slug), ...skip]);
  const stats = new Map(readiness(tracked, day).map((r) => [r.id, { strength: r.strength, solved: r.solved }]));
  const picks: NewPick[] = [];

  while (picks.length < count) {
    const open = PATTERNS.filter((p) => CATALOG.some((c) => c.pattern === p.id && !known.has(c.slug) && !c.paidOnly));
    if (open.length === 0) break;
    const unlocked = open.filter((p) => p.after.every((id) => stats.get(id)!.solved >= 2));
    const pool = unlocked.length > 0 ? unlocked : open;
    // PATTERNS is in learning order and reduce keeps the first of equals.
    const pattern = pool.reduce((a, b) => (stats.get(b.id)!.strength < stats.get(a.id)!.strength ? b : a));
    const stat = stats.get(pattern.id)!;
    const problem = CATALOG.filter((c) => c.pattern === pattern.id && !known.has(c.slug) && !c.paidOnly).sort(
      (a, b) => Number(b.core) - Number(a.core) || a.difficulty - b.difficulty
    )[0];
    picks.push({
      problem,
      why: stat.solved === 0 ? `Your first ${pattern.name.toLowerCase()} problem` : `${pattern.name} is one of your thinnest patterns (${stat.solved} solved)`,
    });
    known.add(problem.slug);
    stats.set(pattern.id, { strength: stat.strength + 1, solved: stat.solved + 1 });
  }
  return picks;
}

/** From someone's own list: weakest patterns first, easier problems first within them. */
export function pickFromList(list: { name: string; problems: NewProblem[] }, tracked: TrackedProblem[], day: DayKey, count: number): NewPick[] {
  const known = new Set(tracked.map((p) => p.slug));
  const strength = new Map(readiness(tracked, day).map((r) => [r.id, r.strength]));
  const weight = (p: NewProblem) => (p.pattern ? strength.get(p.pattern)! : 0);
  return list.problems
    .filter((p) => !known.has(p.slug) && !p.paidOnly)
    .sort((a, b) => weight(a) - weight(b) || a.difficulty - b.difficulty)
    .slice(0, count)
    .map((problem) => ({ problem, why: `From your list ${list.name}` }));
}
