export interface MockProblem {
  slug: string;
  title: string;
  difficulty: 1 | 2 | 3;
  /** In your library already */
  solved: boolean;
  /** Pattern name; only revealed in the debrief */
  pattern: string;
}

export const SHAPES = [
  { id: "medium", label: "One medium, 25 minutes", minutes: 25, slots: [[2]] },
  { id: "pair", label: "Two problems, 45 minutes", minutes: 45, slots: [[1, 2], [2]] },
  { id: "hard", label: "Hard round, 45 minutes", minutes: 45, slots: [[3]] },
] as const;

export type ShapeId = (typeof SHAPES)[number]["id"];
export type Pool = "new" | "solved";

const choose = <T>(list: T[], random: () => number) => list[Math.floor(random() * list.length)];

/**
 * Random problems for a shape, from different patterns where possible.
 * Returns null when the pool can't fill it.
 */
export function pickMock(problems: MockProblem[], shape: ShapeId, pool: Pool, random: () => number = Math.random): MockProblem[] | null {
  const slots: readonly (readonly number[])[] = SHAPES.find((s) => s.id === shape)!.slots;
  const candidates = problems.filter((p) => p.solved === (pool === "solved"));
  const picks: MockProblem[] = [];

  // The pickiest slot goes first so an easier one can't take its only candidate.
  for (const slot of [...slots].sort((a, b) => a.length - b.length)) {
    const fits = candidates.filter((p) => slot.includes(p.difficulty) && !picks.some((q) => q.slug === p.slug));
    if (fits.length === 0) return null;
    const fresh = fits.filter((p) => !picks.some((q) => q.pattern === p.pattern));
    const from = fresh.length > 0 ? fresh : fits;
    // Pattern first, so large patterns don't crowd out small ones.
    const pattern = choose([...new Set(from.map((p) => p.pattern))], random);
    picks.push(choose(from.filter((p) => p.pattern === pattern), random));
  }
  return picks.sort((a, b) => a.difficulty - b.difficulty);
}
