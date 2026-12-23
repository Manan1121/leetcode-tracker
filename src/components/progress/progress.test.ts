import { describe, expect, it } from "vitest";
import { heatmapWeeks, mistakeCounts, weeklyAccuracy } from "./stats";

// A Tuesday
const today = "2026-12-22";

describe("heatmapWeeks", () => {
  const weeks = heatmapWeeks([today, today, "2026-12-20"], today, 26);

  it("starts each column on Sunday and leaves the future empty", () => {
    expect(weeks).toHaveLength(26);
    expect(weeks[0][0]?.day).toBe("2026-06-28");
    expect(weeks[25][0]).toEqual({ day: "2026-12-20", count: 1 });
    expect(weeks[25][2]).toEqual({ day: today, count: 2 });
    expect(weeks[25].slice(3)).toEqual([null, null, null, null]);
  });
});

describe("weeklyAccuracy", () => {
  const event = (day: string, grade: number, kind = "recall", confirmed = true) => ({ day, grade, kind, confirmed });

  it("counts only rated recalls and re-solves, by calendar week", () => {
    const weeks = weeklyAccuracy(
      [event(today, 1), event("2026-12-20", 2, "resolve"), event(today, 4, "solve"), event(today, 1, "recall", false), event("2026-12-19", 3)],
      today
    );
    expect(weeks).toHaveLength(12);
    expect(weeks[11]).toEqual({ start: "2026-12-20", total: 2, passed: 1, rate: 0.5 });
    expect(weeks[10]).toMatchObject({ total: 1, rate: 1 });
    expect(weeks[9].rate).toBeNull();
  });
});

describe("mistakeCounts", () => {
  it("sorts by frequency and ignores anything older than 60 days", () => {
    const result = mistakeCounts(
      [
        { day: today, mistakes: ["misread", "off-by-one"] },
        { day: "2026-12-01", mistakes: ["off-by-one"] },
        { day: "2026-10-01", mistakes: ["misread", "misread"] },
      ],
      today
    );
    expect(result).toEqual([{ id: "off-by-one", count: 2 }, { id: "misread", count: 1 }]);
  });
});
