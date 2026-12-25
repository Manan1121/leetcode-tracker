import { createEmptyCard, default_w, fsrs, type Card, type Grade as FsrsGrade } from "ts-fsrs";
import { addDays, diffDays, keyToDate, type DayKey } from "./dates";

/** 1 Again, 2 Hard, 3 Good, 4 Easy */
export type Grade = 1 | 2 | 3 | 4;
export const GRADES: { grade: Grade; label: string; hint: string }[] = [
  { grade: 1, label: "Again", hint: "Needed the solution" },
  { grade: 2, label: "Hard", hint: "Needed hints or substantial debugging" },
  { grade: 3, label: "Good", hint: "Solved independently" },
  { grade: 4, label: "Easy", hint: "Solved independently and fluently" },
];

export interface MemoryEvent {
  day: DayKey;
  grade: Grade;
}

export interface Memory {
  stability: number;
  difficulty: number;
  lapses: number;
  lastDay: DayKey;
  dueDay: DayKey;
  interval: number;
}

const MAX_INTERVAL = 365;

const scheduler = (retention: number) =>
  fsrs({ request_retention: retention, maximum_interval: MAX_INTERVAL, enable_fuzz: false, enable_short_term: false });

/** Memory state is always the replay of everything that happened to a problem. */
export function replay(events: MemoryEvent[], retention: number): Memory | null {
  if (events.length === 0) return null;
  const engine = scheduler(retention);
  const ordered = [...events].sort((a, b) => a.day.localeCompare(b.day));
  let card: Card = createEmptyCard(keyToDate(ordered[0].day));
  let lapses = 0;
  for (const event of ordered) {
    if (event.grade === 1) lapses++;
    card = engine.next(card, keyToDate(event.day), event.grade as FsrsGrade).card;
  }
  const lastDay = ordered[ordered.length - 1].day;
  const interval = Math.max(1, Math.min(MAX_INTERVAL, card.scheduled_days));
  return { stability: card.stability, difficulty: card.difficulty, lapses, lastDay, interval, dueDay: addDays(lastDay, interval) };
}

const DECAY = default_w[20];
const FACTOR = Math.pow(0.9, -1 / DECAY) - 1;

/** Probability (0-1) of recalling a problem on `day`. */
export function recallOn(memory: { stability: number; lastDay: DayKey }, day: DayKey): number {
  const elapsed = Math.max(0, diffDays(memory.lastDay, day));
  return Math.pow(1 + (FACTOR * elapsed) / memory.stability, -DECAY);
}

/** What each grade would do, for showing on the buttons before you choose. */
export function previewIntervals(events: MemoryEvent[], today: DayKey, retention: number): Record<Grade, number> {
  const days = (grade: Grade) => replay([...events, { day: today, grade }], retention)!.interval;
  return { 1: days(1), 2: days(2), 3: days(3), 4: days(4) };
}

/** A starting suggestion from how long a full solve took. The person always decides. */
export function suggestGrade(minutes: number, difficulty: number, mistakes: number): Grade {
  const target = SOLVE_MINUTES[difficulty] ?? 25;
  if (minutes > target * 2) return 1;
  if (minutes > target * 1.25 || mistakes >= 2) return 2;
  if (minutes <= target * 0.5 && mistakes === 0) return 4;
  return 3;
}

/** Interview pace for a full solve, by LeetCode difficulty. */
export const SOLVE_MINUTES: Record<number, number> = { 1: 12, 2: 22, 3: 35 };

/** For a problem that did get solved, so never "Again". Null when there's too little to go on. */
export function suggestForSolve(minutes: number | null, difficulty: number, failedAttempts: number): Grade | null {
  if ((minutes ?? 0) < 3 && failedAttempts === 0) return null;
  const target = SOLVE_MINUTES[difficulty] ?? 25;
  return Math.max(2, suggestGrade(minutes ?? target, difficulty, failedAttempts)) as Grade;
}
