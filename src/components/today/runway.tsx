"use client";

import Link from "next/link";
import { useState } from "react";
import { addDays, diffDays, formatDay, type DayKey } from "@/lib/core/dates";
import { plural } from "@/lib/client";
import { phaseFor, type Phase } from "@/lib/core/plan";
import { cn } from "@/lib/utils";

const PHASES: Record<Phase, { name: string; bar: string; idle: string }> = {
  learn: { name: "New patterns", bar: "bg-brand", idle: "bg-brand/30" },
  consolidate: { name: "Mostly reviews", bar: "bg-brand/70", idle: "bg-brand/20" },
  taper: { name: "No new topics", bar: "bg-foreground/60", idle: "bg-foreground/15" },
};
const MAX_DAYS = 120;

/**
 * Every day between now and the interview. Bar height is the number of reviews
 * already due that day; shading is what kind of practice the plan calls for.
 */
export function Runway({
  today,
  interviewDate,
  daysLeft,
  upcoming,
  dueToday,
}: {
  today: DayKey;
  interviewDate: DayKey | null;
  daysLeft: number | null;
  upcoming: { day: DayKey; count: number }[];
  dueToday: number;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (interviewDate === null || daysLeft === null) {
    return (
      <p className="border-l-4 border-brand pl-4">
        No interview date set, so the plan is a steady mix. <Link href="/settings" className="link">Set a date</Link> to have it build up to the day.
      </p>
    );
  }
  if (daysLeft === 0) {
    return <p className="border-l-4 border-brand pl-4 text-lg font-semibold">Your interview is today. You&apos;ve done the work. Good luck.</p>;
  }

  const shown = Math.min(daysLeft, MAX_DAYS);
  const days = Array.from({ length: shown }, (_, i) => {
    const day = addDays(today, i);
    return { day, count: i === 0 ? dueToday : upcoming[i - 1]?.count ?? 0, phase: phaseFor(day, interviewDate) };
  });
  const peak = Math.max(4, ...days.map((d) => d.count));
  const phases = (["learn", "consolidate", "taper"] as const)
    .map((phase) => ({ phase, days: days.filter((d) => d.phase === phase) }))
    .filter((p) => p.days.length > 0);
  const active = activeIdx !== null ? days[activeIdx] : null;

  return (
    <section aria-label={`${plural(daysLeft, "day")} until your interview on ${formatDay(interviewDate)}`}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2>{plural(daysLeft, "day")} to your interview</h2>
        {active ? (
          <p className="text-sm tabular-nums text-foreground" aria-live="polite">
            <span className="font-semibold">{formatDay(active.day, { weekday: "short", month: "short", day: "numeric" })}</span>
            {" · "}
            {plural(active.count, "review")}
            {" · "}
            <span className="text-muted-foreground">{PHASES[active.phase].name}</span>
          </p>
        ) : (
          <Link href="/settings" className="text-sm text-muted-foreground hover:text-foreground hover:underline">
            Interview on {formatDay(interviewDate, { weekday: "short", month: "short", day: "numeric" })}
          </Link>
        )}
      </div>
      <div className="flex items-end" onPointerLeave={() => setActiveIdx(null)}>
        <div className="flex h-20 min-w-0 flex-1 items-end gap-px sm:gap-0.5">
          {days.map((d, i) => (
            <button
              key={d.day}
              type="button"
              aria-label={`${formatDay(d.day, { weekday: "short", month: "short", day: "numeric" })}: ${plural(d.count, "review")}, ${PHASES[d.phase].name}`}
              onPointerEnter={() => setActiveIdx(i)}
              onFocus={() => setActiveIdx(i)}
              onBlur={() => setActiveIdx((cur) => (cur === i ? null : cur))}
              onClick={() => setActiveIdx(i)}
              className="group flex h-full min-w-0 flex-1 items-end focus-visible:outline-none"
            >
              <span
                className={cn(
                  "w-full rounded-t-[2px] transition-opacity",
                  d.count > 0 ? PHASES[d.phase].bar : PHASES[d.phase].idle,
                  i === 0 && "outline-2 outline-offset-1 outline-foreground",
                  activeIdx === i && "ring-2 ring-foreground"
                )}
                style={{ height: `${d.count > 0 ? 18 + (d.count / peak) * 82 : 10}%` }}
              />
            </button>
          ))}
        </div>
        <span aria-hidden className="ml-1 h-24 w-1 shrink-0 rounded-t-sm bg-foreground" />
      </div>
      <div className="flex border-t-2 border-foreground pt-2 text-sm">
        {phases.map(({ phase, days: list }) => (
          <span key={phase} className="min-w-0 pr-2" style={{ flex: list.length }}>
            <span className={cn("block font-medium leading-snug", phase !== phases[0].phase && list.length / shown < 0.18 && "sr-only sm:not-sr-only")}>{PHASES[phase].name}</span>
            {phase === phases[0].phase && <span className="block truncate text-muted-foreground">for {plural(diffDays(today, list[list.length - 1].day) + 1, "more day")}</span>}
          </span>
        ))}
      </div>
    </section>
  );
}
