"use client";

import Link from "next/link";
import { useState } from "react";
import { Difficulty } from "@/components/shared/difficulty";
import { RecallBar } from "@/components/shared/memory-status";
import { useCommands } from "@/components/shell/command";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { plural } from "@/lib/client";
import { dueText, type DayKey } from "@/lib/core/dates";
import { PATTERNS, patternName } from "@/lib/core/patterns";
import type { LibraryRow } from "@/server/library";

type Sort = "weakest" | "recent" | "due" | "number";

const SORTS: Record<Sort, (a: LibraryRow, b: LibraryRow) => number> = {
  weakest: (a, b) => a.recall - b.recall || a.number - b.number,
  recent: (a, b) => b.solvedAt - a.solvedAt,
  due: (a, b) => a.dueDay.localeCompare(b.dueDay) || a.recall - b.recall,
  number: (a, b) => a.number - b.number,
};

const NO_FILTERS = { query: "", pattern: "all", difficulty: "all", memory: "all" };

export function SolvedList({ today, rows }: { today: DayKey; rows: LibraryRow[] }) {
  const { openFinder } = useCommands();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState<Sort>("weakest");
  const set = (key: keyof typeof NO_FILTERS) => (value: string) => setFilters((f) => ({ ...f, [key]: value }));

  if (rows.length === 0) {
    return (
      <section className="space-y-4">
        <p className="max-w-[60ch]">
          Nothing here yet. Connect your LeetCode username in Settings and your solves appear on their own, or log one yourself.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/settings">Connect LeetCode</Link>
          </Button>
          <Button variant="outline" onClick={openFinder}>Log a solve</Button>
        </div>
      </section>
    );
  }

  const query = filters.query.trim().toLowerCase();
  const shown = rows
    .filter(
      (r) =>
        (!query || r.title.toLowerCase().includes(query) || String(r.number).startsWith(query)) &&
        (filters.pattern === "all" || (r.pattern ?? "other") === filters.pattern) &&
        (filters.difficulty === "all" || String(r.difficulty) === filters.difficulty) &&
        (filters.memory === "all" || r.secure === (filters.memory === "secure"))
    )
    .sort(SORTS[sort]);
  const filtered = shown.length !== rows.length;

  const present = new Set(rows.map((r) => r.pattern ?? "other"));
  const patternOptions: [string, string][] = [
    ["all", "All patterns"],
    ...PATTERNS.filter((p) => present.has(p.id)).map((p): [string, string] => [p.id, p.name]),
    ...(present.has("other") ? [["other", "Other"] as [string, string]] : []),
  ];

  return (
    <section className="space-y-4">
      <div className="space-y-3">
        <Input
          type="search"
          value={filters.query}
          onChange={(e) => set("query")(e.target.value)}
          aria-label="Search by title or number"
          placeholder="Search by title or number"
        />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Filter label="Pattern" value={filters.pattern} onChange={set("pattern")} options={patternOptions} />
          <Filter
            label="Difficulty"
            value={filters.difficulty}
            onChange={set("difficulty")}
            options={[["all", "Any difficulty"], ["1", "Easy"], ["2", "Medium"], ["3", "Hard"]]}
          />
          <Filter
            label="Memory"
            value={filters.memory}
            onChange={set("memory")}
            options={[["all", "Any memory"], ["secure", "Secure"], ["fading", "Fading"]]}
          />
          <Filter
            label="Sort by"
            value={sort}
            onChange={(v) => setSort(v as Sort)}
            options={[["weakest", "Weakest memory"], ["recent", "Recently solved"], ["due", "Next due"], ["number", "Number"]]}
          />
        </div>
      </div>

      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground" role="status">
          {filtered ? `${shown.length} of ${plural(rows.length, "problem")}` : plural(rows.length, "problem")}
        </p>
        {filtered && shown.length > 0 && (
          <Button variant="ghost" size="sm" className="h-9" onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>
        )}
      </div>

      {shown.length === 0 ? (
        <div className="panel space-y-3 px-4 py-6 sm:px-5">
          <p>No problems match these filters.</p>
          <Button variant="outline" onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>
        </div>
      ) : (
        <ul className="panel divide-y">
          {shown.map((r) => {
            const pattern = r.pattern ? patternName(r.pattern) : "Other";
            return (
              <li
                key={r.slug}
                className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-3 px-4 py-2.5 sm:grid-cols-[2.75rem_minmax(0,1fr)_6.5rem_7rem_9rem] sm:px-5"
              >
                <span className="text-sm tabular-nums text-muted-foreground">{r.number}</span>
                <div className="min-w-0">
                  <Link href={`/library/${r.slug}`} className="flex min-h-9 items-center font-semibold break-words hover:underline">
                    {r.title}
                  </Link>
                  <p className="hidden text-sm text-muted-foreground sm:block">{pattern}</p>
                </div>
                <div className="col-start-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground sm:contents">
                  <Difficulty level={r.difficulty} />
                  <span className="sm:hidden">{pattern}</span>
                  <RecallBar recall={r.recall} className="text-foreground" />
                  <span className="text-sm text-muted-foreground">{dueText(r.dueDay, today)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Filter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <div className="min-w-0 space-y-1">
      <span aria-hidden className="block text-sm font-medium">{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([id, name]) => (
            <SelectItem key={id} value={id}>{name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
