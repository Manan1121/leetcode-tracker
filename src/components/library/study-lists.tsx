"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Meter } from "@/components/shared/meter";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CATALOG, PATTERNS } from "@/lib/core/patterns";
import type { StudyListData } from "@/server/lists";
import { AddListDialog, OwnList } from "./own-list";
import { ProblemRows } from "./problem-rows";

const BUILT_IN = [
  { id: "blind", name: "Blind 75", problems: CATALOG.filter((p) => p.core) },
  { id: "neetcode", name: "NeetCode 150", problems: CATALOG },
];

export function StudyLists({ solved, lists }: { solved: ReadonlySet<string>; lists: StudyListData[] }) {
  const [choice, setChoice] = useState(lists.find((l) => l.focus)?.id ?? "blind");
  const [adding, setAdding] = useState(false);
  const own = lists.find((l) => l.id === choice);
  const builtIn = BUILT_IN.find((l) => l.id === choice) ?? BUILT_IN[0];
  const current = own ?? builtIn;
  const done = current.problems.filter((p) => solved.has(p.slug)).length;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={current.id} onValueChange={setChoice}>
          <SelectTrigger aria-label="Study list" className="w-full bg-card sm:w-64"><SelectValue /></SelectTrigger>
          <SelectContent>
            {[...BUILT_IN, ...lists].map((l) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => setAdding(true)}><Plus /> Add your own list</Button>
        <Meter value={done} max={current.problems.length} label={`${done} of ${current.problems.length} solved`} className="sm:ml-auto" />
      </div>

      {own ? (
        <OwnList key={own.id} list={own} solved={solved} onDeleted={() => setChoice("blind")} />
      ) : (
        <div className="panel divide-y overflow-hidden">
          {PATTERNS.map((pattern) => {
            const group = builtIn.problems.filter((p) => p.pattern === pattern.id);
            if (group.length === 0) return null;
            const count = group.filter((p) => solved.has(p.slug)).length;
            return (
              <details key={pattern.id}>
                <summary className="flex min-h-12 cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted focus-visible:-outline-offset-2 sm:px-5">
                  <span className="font-semibold">{pattern.name}</span>
                  <Meter value={count} max={group.length} label={`${count} of ${group.length}`} className="ml-auto w-38 sm:w-40" />
                </summary>
                <ProblemRows problems={group} solved={solved} />
              </details>
            );
          })}
        </div>
      )}
      <AddListDialog open={adding} onOpenChange={setAdding} onAdded={setChoice} />
    </section>
  );
}
