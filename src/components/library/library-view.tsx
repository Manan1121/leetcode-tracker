"use client";

import { useRouter, useSearchParams } from "next/navigation";
import type { DayKey } from "@/lib/core/dates";
import type { LibraryRow } from "@/server/library";
import type { StudyListData } from "@/server/lists";
import { Segmented } from "./segmented";
import { SolvedList } from "./solved-list";
import { StudyLists } from "./study-lists";

export function LibraryView({ today, rows, lists }: { today: DayKey; rows: LibraryRow[]; lists: StudyListData[] }) {
  const router = useRouter();
  const view = useSearchParams().get("view") === "lists" ? "lists" : "solved";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1>Library</h1>
        <Segmented
          label="View"
          value={view}
          options={[
            ["solved", "Solved"],
            ["lists", "Study lists"],
          ]}
          onChange={(next) => router.replace(next === "lists" ? "/library?view=lists" : "/library", { scroll: false })}
        />
      </div>
      {view === "lists" ? <StudyLists solved={new Set(rows.map((r) => r.slug))} lists={lists} /> : <SolvedList today={today} rows={rows} />}
    </div>
  );
}
