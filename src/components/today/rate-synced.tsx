"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { GradeButtons, formatInterval } from "@/components/shared/grade-buttons";
import { Button } from "@/components/ui/button";
import { api, errorText, plural } from "@/lib/client";
import { relativeDay, type DayKey } from "@/lib/core/dates";
import type { Grade } from "@/lib/core/memory";
import type { TodayData } from "@/server/today";

const SHOWN = 3;

/** Solves that arrived from LeetCode and only need a rating. */
export function RateSynced({ solves, today }: { solves: TodayData["toRate"]; today: DayKey }) {
  const router = useRouter();
  const [rated, setRated] = useState<Set<string>>(new Set());
  const [all, setAll] = useState(false);
  const left = solves.filter((s) => !rated.has(s.reviewId));
  if (left.length === 0) return null;

  const undo = async (id: string) => {
    try {
      await api(`/api/reviews/${id}?undo`, { method: "DELETE" });
      setRated((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      router.refresh();
    } catch (error) {
      toast.error(errorText(error));
    }
  };

  const rate = async (solve: TodayData["toRate"][number], grade: Grade) => {
    setRated((prev) => new Set(prev).add(solve.reviewId));
    try {
      const { interval } = await api<{ interval: number }>(`/api/reviews/${solve.reviewId}`, { method: "PATCH", body: { grade } });
      toast.success(`${solve.title} — next review in ${formatInterval(interval)}`, {
        action: { label: "Undo", onClick: () => void undo(solve.reviewId) },
      });
      router.refresh();
    } catch (error) {
      setRated((prev) => {
        const next = new Set(prev);
        next.delete(solve.reviewId);
        return next;
      });
      toast.error(errorText(error));
    }
  };

  return (
    <section className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2>Rate synced solves ({left.length})</h2>
        <span className="text-xs text-muted-foreground">Counted as Good until changed</span>
      </div>
      <ul className="panel divide-y">
        {left.slice(0, all ? undefined : SHOWN).map((s) => {
          const details = [
            relativeDay(s.day, today),
            s.minutes !== null ? `${s.minutes}m` : null,
            s.failedAttempts !== null ? (s.failedAttempts === 0 ? "first try" : plural(s.failedAttempts, "failed attempt")) : null,
          ].filter(Boolean);

          return (
            <li key={s.reviewId} className="grid items-center gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="min-w-0">
                <Link href={`/library/${s.slug}`} className="font-semibold hover:underline">
                  {s.title}
                </Link>
                <p className="text-xs text-muted-foreground">{details.join(" · ")}</p>
              </div>
              <GradeButtons
                compact
                intervals={s.intervals}
                suggested={s.suggested ?? undefined}
                onGrade={(grade) => void rate(s, grade)}
                label={`How did ${s.title} go?`}
              />
            </li>
          );
        })}
      </ul>
      {!all && left.length > SHOWN && (
        <Button variant="ghost" size="sm" onClick={() => setAll(true)}>
          Show {plural(left.length - SHOWN, "more solve")}
        </Button>
      )}
    </section>
  );
}
