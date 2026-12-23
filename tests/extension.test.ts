import { describe, expect, it } from "vitest";
import "../extension/lib.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a classic script, so it has no types
const LCT = (globalThis as any).LCT;
const TOKEN = "lct_" + "a".repeat(43);

describe("verdict", () => {
  it("waits until judging is finished", () => {
    expect(LCT.verdict({ state: "PENDING" })).toBeNull();
    expect(LCT.verdict({ state: "STARTED" })).toBeNull();
    expect(LCT.verdict({ state: "SUCCESS", ai_state: "PENDING", status_code: 10 })).toBeNull();
  });
  it("accepts a clean pass, with or without the second check", () => {
    expect(LCT.verdict({ state: "SUCCESS", status_code: 10, compare_result: "1111" })).toBe("accepted");
    expect(LCT.verdict({ state: "SUCCESS", ai_state: "SUCCESS", status_code: 10 })).toBe("accepted");
  });
  it("counts an accepted status with a failed case as a failure, as LeetCode does", () => {
    expect(LCT.verdict({ state: "SUCCESS", status_code: 10, compare_result: "1101" })).toBe("failed");
  });
  it("counts wrong answers and timeouts, not compile errors or judge faults", () => {
    for (const code of [11, 12, 13, 14, 15]) expect(LCT.verdict({ state: "SUCCESS", status_code: code })).toBe("failed");
    for (const code of [16, 20, 30]) expect(LCT.verdict({ state: "SUCCESS", status_code: code })).toBe("ignored");
  });
});

describe("timer", () => {
  const now = Date.UTC(2026, 11, 22, 12);
  const on = { now, last: now - 1000, visible: true, lastInput: now };
  it("counts only visible, active time", () => {
    expect(LCT.tick(LCT.newTimer(), on).ms).toBe(1000);
    expect(LCT.tick(LCT.newTimer(), { ...on, visible: false }).ms).toBe(0);
    expect(LCT.tick(LCT.newTimer(), { ...on, lastInput: now - 11 * 60_000 }).ms).toBe(0);
  });
  it("ignores the gap after the computer slept", () => {
    expect(LCT.tick(LCT.newTimer(), { ...on, last: now - 3_600_000 }).ms).toBe(2000);
  });
  it("stops once solved, and starts over for a later attempt", () => {
    const done = { ms: 0, failed: 0, done: true, at: now };
    expect(LCT.tick(done, on).ms).toBe(0);
    expect(LCT.resumeTimer(done, now + 3_600_000).done).toBe(true);
    expect(LCT.resumeTimer(done, now + 7 * 3_600_000)).toEqual(LCT.newTimer());
  });
  it("carries on an unfinished attempt after a reload", () => {
    const open = { ms: 90_000, failed: 2, done: false, at: now };
    expect(LCT.resumeTimer(open, now + 3_600_000)).toEqual(open);
    expect(LCT.minutesOf(open)).toBe(2);
    expect(LCT.minutesOf(LCT.newTimer())).toBeNull();
  });
});

describe("connection code", () => {
  it("reads the address and token", () => {
    expect(LCT.parseCode(` http://localhost:3000#${TOKEN} `)).toEqual({ origin: "http://localhost:3000", token: TOKEN });
    expect(LCT.permissionFor("http://localhost:3000")).toBe("http://localhost/*");
  });
  it("refuses anything else, including unencrypted addresses", () => {
    for (const bad of ["", "hello", TOKEN, "https://a.com", "https://a.com#nope", `http://a.com#${TOKEN}`, `ftp://a.com#${TOKEN}`]) {
      expect(LCT.parseCode(bad)).toBeNull();
    }
  });
});

it("finds the problem in problem and contest addresses", () => {
  expect(LCT.slugFromPath("/problems/two-sum/description/")).toBe("two-sum");
  expect(LCT.slugFromPath("/contest/weekly-1/problems/two-sum/")).toBe("two-sum");
  expect(LCT.slugFromPath("/problemset/")).toBeNull();
});

it("keeps a solve only when trying again could help", () => {
  expect([401, 429, 500, 503].every(LCT.shouldRetry)).toBe(true);
  expect([400, 404, 413].some(LCT.shouldRetry)).toBe(false);
});
