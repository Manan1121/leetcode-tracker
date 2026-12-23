import { describe, expect, it } from "vitest";
import { pickMock, type MockProblem } from "./pick";
import { finishSession, isComplete, shouldLog, startSession } from "./session";

const problem = (slug: string, difficulty: 1 | 2 | 3, pattern: string, solved = false): MockProblem => ({ slug, title: slug, difficulty, pattern, solved });

const list = [
  problem("easy-a", 1, "Stack"),
  problem("medium-a", 2, "Stack"),
  problem("medium-b", 2, "Trees"),
  problem("hard-a", 3, "Graphs", true),
];

describe("pickMock", () => {
  it("fills two slots from different patterns, easier first", () => {
    for (const r of [0, 0.3, 0.6, 0.99]) {
      const picks = pickMock(list, "pair", "new", () => r)!;
      expect(picks).toHaveLength(2);
      expect(picks[0].difficulty).toBeLessThanOrEqual(picks[1].difficulty);
      expect(picks[1].difficulty).toBe(2);
      expect(new Set(picks.map((p) => p.pattern)).size).toBe(2);
    }
  });

  it("keeps the only medium for the slot that needs it", () => {
    const picks = pickMock([problem("e", 1, "Stack"), problem("m", 2, "Stack")], "pair", "new", () => 0.99)!;
    expect(picks.map((p) => p.slug)).toEqual(["e", "m"]);
  });

  it("respects the pool and says when it is too small", () => {
    expect(pickMock(list, "hard", "solved")?.[0].slug).toBe("hard-a");
    expect(pickMock(list, "hard", "new")).toBeNull();
  });
});

describe("session", () => {
  const start = startSession(list.slice(1, 3), 45, 1000);

  it("splits the time used between problems", () => {
    const done = finishSession(start, 1000 + 30 * 60_000);
    expect(done.problems.map((p) => p.minutes)).toEqual(["15", "15"]);
  });

  it("does not log an unsolved problem that isn't in the library", () => {
    expect(shouldLog({ outcome: "unsolved", solved: false })).toBe(false);
    expect(shouldLog({ outcome: "unsolved", solved: true })).toBe(true);
    expect(shouldLog({ outcome: "partial", solved: false })).toBe(true);
    expect(isComplete({ ...start.problems[0], outcome: "unsolved", minutes: "10" })).toBe(true);
    expect(isComplete({ ...start.problems[0], outcome: "solved", minutes: "10" })).toBe(false);
  });
});
