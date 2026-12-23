import { PROMPTS, type Prompt } from "@/data/pattern-prompts";
import { catalogBySlug, PATTERNS, type PatternId } from "./patterns";

export interface Question {
  prompt: Prompt;
  title: string;
  answer: PatternId;
  options: PatternId[];
}

/** Patterns that are easy to mix up make better wrong answers than random ones. */
const LOOKALIKES: Partial<Record<PatternId, PatternId[]>> = {
  "arrays-hashing": ["two-pointers", "sliding-window", "heap"],
  "two-pointers": ["sliding-window", "binary-search", "arrays-hashing"],
  "sliding-window": ["dp-1d", "arrays-hashing", "stack"],
  stack: ["two-pointers", "linked-list", "heap"],
  "binary-search": ["two-pointers", "greedy", "heap"],
  "linked-list": ["stack", "trees", "graphs"],
  trees: ["backtracking", "heap", "tries"],
  intervals: ["sliding-window", "binary-search", "stack"],
  heap: ["binary-search", "stack", "arrays-hashing"],
  backtracking: ["greedy", "trees", "heap"],
  graphs: ["dp-2d", "backtracking", "trees"],
  "dp-1d": ["greedy", "sliding-window", "two-pointers"],
  greedy: ["binary-search", "sliding-window", "stack"],
  tries: ["trees", "stack", "sliding-window"],
  "dp-2d": ["backtracking", "two-pointers", "greedy"],
  "bit-manipulation": ["two-pointers", "dp-1d", "greedy"],
  "math-geometry": ["graphs", "dp-2d", "two-pointers"],
  "advanced-graphs": ["dp-2d", "backtracking", "trees"],
};

function shuffle<T>(list: readonly T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A round of questions, mixing in some that were missed before. */
export function makeRound(count: number, missed: readonly string[], random: () => number = Math.random): Question[] {
  const again = new Set(missed);
  const shuffled = shuffle(PROMPTS, random);
  // At most half are repeats, so a round still brings something new.
  const repeats = shuffled.filter((p) => again.has(p.slug)).slice(0, Math.floor(count / 2));
  const chosen = [...repeats, ...shuffled.filter((p) => !again.has(p.slug))].slice(0, count);
  return shuffle(chosen, random).map((prompt) => {
    const problem = catalogBySlug(prompt.slug)!;
    const allowed = (id: PatternId) => id !== problem.pattern && !prompt.also?.includes(id);
    const close = (LOOKALIKES[problem.pattern] ?? []).filter(allowed);
    const others = shuffle(PATTERNS.map((p) => p.id).filter((id) => allowed(id) && !close.includes(id)), random);
    return { prompt, title: problem.title, answer: problem.pattern, options: shuffle([problem.pattern, ...[...close, ...others].slice(0, 3)], random) };
  });
}
