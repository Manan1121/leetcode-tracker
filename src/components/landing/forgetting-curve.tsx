"use client";

import { useState } from "react";
import { GradeButtons } from "@/components/shared/grade-buttons";
import { Button } from "@/components/ui/button";
import { addDays, diffDays } from "@/lib/core/dates";
import { recallOn, replay, type Grade, type Memory, type MemoryEvent } from "@/lib/core/memory";
import { cn } from "@/lib/utils";

/** An example timeline: solve on day 0, interview on day 45. */
const START = "2026-01-01";
const INTERVIEW = 45;
const TARGET = 0.9;
const MAX_SESSIONS = 10;

interface Session {
  day: number;
  grade: Grade;
  memory: Memory;
}

/** Each review happens on the day the scheduler asks for it, so one rating moves all the later ones. */
function simulate(grades: Grade[]) {
  const events: MemoryEvent[] = [];
  const sessions: Session[] = [];
  let day = START;
  for (const grade of grades) {
    const offset = diffDays(START, day);
    if (offset >= INTERVIEW) break;
    events.push({ day, grade });
    const memory = replay(events, TARGET)!;
    sessions.push({ day: offset, grade, memory });
    day = memory.dueDay;
  }
  return { sessions, nextDue: diffDays(START, day) };
}

const x = (day: number) => (day / INTERVIEW) * 100;
const y = (recall: number) => (1 - recall) * 100;

/** Recall on each day from `from` to `to`, as SVG path points. */
function curve(memory: Memory, from: number, to: number) {
  return Array.from({ length: to - from + 1 }, (_, i) => `${x(from + i)},${y(recallOn(memory, addDays(START, from + i)))}`);
}

const tone = (recall: number) => (recall >= 0.9 ? "text-solid" : recall >= 0.7 ? "text-shaky" : "text-forgot");
const DOT: Record<Grade, string> = { 1: "bg-forgot", 2: "bg-shaky", 3: "bg-solid", 4: "bg-solid" };
const percent = (recall: number) => `${Math.round(recall * 100)}%`;

export function ForgettingCurve() {
  const [grades, setGrades] = useState<Grade[]>([3, 3]);
  const { sessions, nextDue } = simulate(grades);
  const interviewDay = addDays(START, INTERVIEW);
  const onTheDay = recallOn(sessions[sessions.length - 1].memory, interviewDay);
  const solveOnce = simulate(grades.slice(0, 1)).sessions[0].memory;
  const onceOnTheDay = recallOn(solveOnce, interviewDay);
  const canAdd = nextDue < INTERVIEW && sessions.length < MAX_SESSIONS;

  // One falling stretch per session; each review jumps straight back to 100%.
  const line = sessions
    .flatMap((session, i) => [`${x(session.day)},0`, ...curve(session.memory, session.day, sessions[i + 1]?.day ?? INTERVIEW).slice(1)])
    .join(" ");

  return (
    <figure className="panel grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="min-w-0 space-y-4">
        <figcaption>
          <h2>One problem, {INTERVIEW} days before an interview</h2>
          <p className="mt-1 text-sm text-muted-foreground">Change how a review went, or add one, and watch what you would still remember.</p>
        </figcaption>

        <p aria-live="polite" className="text-lg">
          Chance of recalling it on interview day: <strong className={cn("text-2xl tabular-nums", tone(onTheDay))}>{percent(onTheDay)}</strong>
          {sessions.length > 1 && <span className="block text-sm text-muted-foreground">Solved once and never reviewed: {percent(onceOnTheDay)}</span>}
        </p>

        <div
          role="img"
          aria-label={`Recall over ${INTERVIEW} days with ${sessions.length === 1 ? "a single solve" : `${sessions.length - 1} reviews, on days ${sessions.slice(1).map((s) => s.day).join(", ")}`}, ending at ${percent(onTheDay)}.`}
          className="pr-1 pl-10"
        >
          <div className="relative mt-2 h-56 sm:h-64">
            {[1, 0.5, 0].map((level) => (
              <span key={level} className="absolute right-full mr-2 -translate-y-1/2 text-xs tabular-nums text-muted-foreground" style={{ top: `${y(level)}%` }}>
                {percent(level)}
              </span>
            ))}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" fill="none">
              {[1, 0.5, 0].map((level) => (
                <line key={level} x1="0" x2="100" y1={y(level)} y2={y(level)} className="stroke-border" vectorEffect="non-scaling-stroke" />
              ))}
              {sessions.length > 1 && (
                <polyline points={curve(solveOnce, 0, INTERVIEW).join(" ")} className="stroke-muted-foreground" strokeWidth="1.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
              )}
              <polyline points={line} className="stroke-foreground" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <span className="absolute inset-y-0 right-0 w-1 translate-x-1/2 rounded-sm bg-foreground" />
            {sessions.map((session) => (
              <span key={session.day} className={cn("absolute top-0 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card", DOT[session.grade])} style={{ left: `${x(session.day)}%` }} />
            ))}
            <span className={cn("absolute right-0 size-3 translate-x-1/2 -translate-y-1/2 rounded-full bg-current ring-2 ring-card", tone(onTheDay))} style={{ top: `${y(onTheDay)}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted-foreground">
            <span>First solve</span>
            <span className="font-semibold text-foreground">Interview, day {INTERVIEW}</span>
          </div>
        </div>
      </div>

      <div className="min-w-0 space-y-4">
        <ol className="space-y-3">
          {sessions.map((session, i) => {
            const name = i === 0 ? "First solve" : `Review ${i}`;
            return (
              <li key={i} className="space-y-1.5">
                <p className="text-sm font-medium">
                  {name} <span className="font-normal text-muted-foreground">on day {session.day}</span>
                </p>
                <GradeButtons
                  compact
                  label={`How ${name.toLowerCase()} went`}
                  value={session.grade}
                  onGrade={(grade) => setGrades((current) => current.map((g, n) => (n === i ? grade : g)))}
                />
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={!canAdd} onClick={() => setGrades([...sessions.map((s) => s.grade), 3])}>
            Add the next review
          </Button>
          <Button type="button" variant="ghost" disabled={sessions.length === 1} onClick={() => setGrades(sessions.slice(0, -1).map((s) => s.grade))}>
            Remove last review
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          {canAdd
            ? `The next review would be on day ${nextDue}.`
            : nextDue >= INTERVIEW
              ? "No further review is due before the interview."
              : `This example stops at ${MAX_SESSIONS - 1} reviews.`}
        </p>
      </div>
    </figure>
  );
}
