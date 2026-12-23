import type { Grade } from "@/lib/core/memory";
import type { MockProblem } from "./pick";

export const CHECKLIST = [
  "Ask clarifying questions",
  "State a brute force and its complexity",
  "Explain the better approach before coding",
  "Code it",
  "Walk through a test case",
  "State the final time and space complexity",
];

export type Outcome = "solved" | "partial" | "unsolved";

export interface SessionProblem extends MockProblem {
  checked: boolean[];
  outcome: Outcome | null;
  minutes: string;
  grade: Grade | null;
  mistakes: string[];
  /** Already written to the library, so a retry must not log it again */
  saved: boolean;
}

export interface MockState {
  startedAt: number;
  endsAt: number;
  /** Set once the interview is over and the debrief has begun */
  finishedAt: number | null;
  problems: SessionProblem[];
}

export function startSession(picks: MockProblem[], minutes: number, now: number): MockState {
  return {
    startedAt: now,
    endsAt: now + minutes * 60_000,
    finishedAt: null,
    problems: picks.map((p) => ({ ...p, checked: CHECKLIST.map(() => false), outcome: null, minutes: "", grade: null, mistakes: [], saved: false })),
  };
}

const clampMinutes = (n: number) => Math.min(600, Math.max(0, Math.round(n)));
export const elapsedMinutes = (state: MockState, now: number) => Math.max(1, clampMinutes(((state.finishedAt ?? now) - state.startedAt) / 60_000));

export function finishSession(state: MockState, now: number): MockState {
  const done = { ...state, finishedAt: now };
  const share = String(Math.max(1, clampMinutes(elapsedMinutes(done, now) / done.problems.length)));
  return { ...done, problems: done.problems.map((p) => ({ ...p, minutes: share })) };
}

/** A problem you didn't solve and have never solved must not enter the library. */
export const shouldLog = (p: Pick<SessionProblem, "outcome" | "solved">) => p.outcome !== "unsolved" || p.solved;

export const isComplete = (p: SessionProblem) => p.outcome !== null && p.minutes !== "" && (!shouldLog(p) || p.grade !== null);

export const minutesValue = (p: SessionProblem) => clampMinutes(Number(p.minutes) || 0);
