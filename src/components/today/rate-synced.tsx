"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { GradeButtons } from "@/components/shared/grade-buttons";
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

  const rate = async (id: string, grade: Grade) => {
    setRated((prev) => new Set(prev).add(id));
    try {
      await api(`/api/reviews/${id}`, { method: "PATCH", body: { grade } });
      router.refresh();
    } catch (error) {
      setRated((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      toast.error(errorText(error));
    }
  };

  return (
    <section>
      <h2>How did {left.length === 1 ? "this one" : "these"} go?</h2>
      <p className="mb-3 mt-1 text-sm text-muted-foreground">From LeetCode. They&apos;re scheduled as Good until you say otherwise.</p>
      <ul className="panel divide-y">
        {left.slice(0, all ? undefined : SHOWN).map((s) => (
          <li key={s.reviewId} className="grid items-center gap-3 px-4 py-3 sm:grid-cols-[1fr_20rem]">
            <span className="min-w-0">
              <span className="font-medium">{s.title}</span>
              <span className="ml-2 text-sm text-muted-foreground">solved {relativeDay(s.day, today)}</span>
            </span>
            <GradeButtons compact onGrade={(grade) => void rate(s.reviewId, grade)} label={`How did ${s.title} go?`} />
          </li>
        ))}
      </ul>
      {!all && left.length > SHOWN && (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAll(true)}>
          Show {plural(left.length - SHOWN, "more solve")}
        </Button>
      )}
    </section>
  );
}
