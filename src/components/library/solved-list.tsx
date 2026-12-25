"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ExternalLink, MoreHorizontal, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Difficulty } from "@/components/shared/difficulty";
import { RecallBar } from "@/components/shared/memory-status";
import { useCommands } from "@/components/shell/command";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, errorText, leetcodeUrl, plural } from "@/lib/client";
import { dueText, type DayKey } from "@/lib/core/dates";
import { PATTERNS, patternName } from "@/lib/core/patterns";
import { cn } from "@/lib/utils";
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
  const router = useRouter();
  const { openFinder } = useCommands();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState<Sort>("weakest");
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmRemove, setConfirmRemove] = useState<{ ids: string[]; label: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const lastClickedIdx = useRef<number | null>(null);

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

  const shownIds = shown.map((r) => r.submissionId);
  const selectedShownCount = shownIds.filter((id) => selected.has(id)).length;
  const allShownSelected = shown.length > 0 && selectedShownCount === shown.length;

  const toggleOne = (id: string, index: number, shiftKey: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const shouldSelect = !prev.has(id);
      if (shiftKey && lastClickedIdx.current !== null) {
        const from = Math.min(lastClickedIdx.current, index);
        const to = Math.max(lastClickedIdx.current, index);
        for (let i = from; i <= to; i++) {
          const rangeId = shown[i]?.submissionId;
          if (!rangeId) continue;
          if (shouldSelect) next.add(rangeId);
          else next.delete(rangeId);
        }
      } else if (shouldSelect) {
        next.add(id);
      } else {
        next.delete(id);
      }
      lastClickedIdx.current = index;
      return next;
    });
  };

  const toggleAllShown = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allShownSelected) {
        for (const id of shownIds) next.delete(id);
      } else {
        for (const id of shownIds) next.add(id);
      }
      return next;
    });
  };

  const runBulk = async (ids: string[], action: "reset" | "remove") => {
    if (ids.length === 0 || busy) return;
    setBusy(true);
    try {
      const { count } = await api<{ count: number }>("/api/submissions/bulk", {
        body: { ids, action },
      });
      setSelected((prev) => {
        const next = new Set(prev);
        for (const id of ids) next.delete(id);
        return next;
      });
      if (action === "remove") setConfirmRemove(null);
      toast.success(
        action === "reset"
          ? `Reset progress on ${plural(count, "problem")} — due today`
          : `Removed ${plural(count, "problem")} from library`
      );
      router.refresh();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const present = new Set(rows.map((r) => r.pattern ?? "other"));
  const patternOptions: [string, string][] = [
    ["all", "All patterns"],
    ...PATTERNS.filter((p) => present.has(p.id)).map((p): [string, string] => [p.id, p.name]),
    ...(present.has("other") ? [["other", "Other"] as [string, string]] : []),
  ];

  return (
    <section className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-[minmax(0,1.5fr)_repeat(4,minmax(0,1fr))]">
        <div className="col-span-2 lg:col-span-1">
          <Input
            type="search"
            value={filters.query}
            onChange={(e) => set("query")(e.target.value)}
            aria-label="Search by title or number"
            placeholder="Search by title or number…"
          />
        </div>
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
          options={[["weakest", "Sort: Weakest"], ["recent", "Sort: Recent"], ["due", "Sort: Next due"], ["number", "Sort: Number"]]}
        />
      </div>

      {editing ? (
        <div className="panel sticky top-18 z-20 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium select-none">
            <input
              type="checkbox"
              checked={allShownSelected}
              onChange={toggleAllShown}
              className="size-4 accent-foreground"
            />
            {selected.size > 0 ? `${selected.size} selected` : `Select all (${shown.length})`}
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="h-8"
              disabled={selected.size === 0 || busy}
              onClick={() => void runBulk([...selected], "reset")}
            >
              <RotateCcw className="size-3.5" /> Reset{selected.size > 0 ? ` (${selected.size})` : ""}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="h-8"
              disabled={selected.size === 0 || busy}
              onClick={() =>
                setConfirmRemove({
                  ids: [...selected],
                  label: selected.size === 1 ? "this problem" : `${selected.size} problems`,
                })
              }
            >
              <Trash2 className="size-3.5" /> Remove{selected.size > 0 ? ` (${selected.size})` : ""}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-8"
              onClick={() => {
                setEditing(false);
                setSelected(new Set());
                lastClickedIdx.current = null;
              }}
            >
              Done
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground" role="status">
            {filtered ? `${shown.length} of ${plural(rows.length, "problem")}` : plural(rows.length, "problem")}
          </p>
          <div className="flex items-center gap-2">
            {filtered && shown.length > 0 && (
              <Button variant="ghost" size="sm" className="h-8" onClick={() => setFilters(NO_FILTERS)}>
                Clear filters
              </Button>
            )}
            <Button variant="outline" size="sm" className="h-8" onClick={() => setEditing(true)}>
              Edit library
            </Button>
          </div>
        </div>
      )}

      {shown.length === 0 ? (
        <div className="panel space-y-3 px-4 py-6 sm:px-5">
          <p>No problems match these filters.</p>
          <Button variant="outline" onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>
        </div>
      ) : (
        <ul className="panel divide-y">
          {shown.map((r, idx) => {
            const pattern = r.pattern ? patternName(r.pattern) : "Other";
            const isSelected = selected.has(r.submissionId);
            return (
              <li
                key={r.slug}
                className={cn(
                  "group grid items-center gap-x-3 px-4 py-2.5 sm:px-5",
                  editing
                    ? "grid-cols-[auto_2.5rem_minmax(0,1fr)_auto] sm:grid-cols-[auto_2.75rem_minmax(0,1fr)_5.5rem_7rem_7.5rem_auto]"
                    : "grid-cols-[2.5rem_minmax(0,1fr)_auto] sm:grid-cols-[2.75rem_minmax(0,1fr)_5.5rem_7rem_7.5rem_auto]",
                  isSelected && "bg-brand-wash/60"
                )}
              >
                {editing && (
                  <input
                    type="checkbox"
                    checked={isSelected}
                    aria-label={`Select ${r.title}`}
                    onChange={() => {}}
                    onClick={(e) => toggleOne(r.submissionId, idx, e.shiftKey)}
                    className="size-4 cursor-pointer accent-foreground"
                  />
                )}
                <span className="text-sm tabular-nums text-muted-foreground">{r.number}</span>
                <div className="min-w-0">
                  <Link href={`/library/${r.slug}`} className="flex min-h-8 items-center font-semibold break-words hover:underline">
                    {r.title}
                  </Link>
                  <p className="hidden text-xs text-muted-foreground sm:block">{pattern}</p>
                </div>
                <div
                  className={cn(
                    "flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground sm:contents",
                    editing ? "col-start-3" : "col-start-2"
                  )}
                >
                  <Difficulty level={r.difficulty} />
                  <span className="text-xs sm:hidden">{pattern}</span>
                  <RecallBar recall={r.recall} className="text-foreground" />
                  <span className="text-sm text-muted-foreground">{dueText(r.dueDay, today)}</span>
                </div>
                <div
                  className={cn(
                    "row-start-1 flex items-center gap-1 sm:col-start-auto sm:row-start-auto",
                    editing ? "col-start-4" : "col-start-3"
                  )}
                >
                  {editing ? (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2.5"
                        disabled={busy}
                        aria-label={`Reset ${r.title}`}
                        onClick={() => void runBulk([r.submissionId], "reset")}
                      >
                        Reset
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2.5 text-destructive hover:text-destructive"
                        disabled={busy}
                        aria-label={`Remove ${r.title}`}
                        onClick={() => setConfirmRemove({ ids: [r.submissionId], label: r.title })}
                      >
                        Remove
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button asChild variant="ghost" size="sm" className="h-8 px-2.5">
                        <Link href={`/review?slug=${r.slug}`} aria-label={`Review ${r.title}`}>
                          Review
                        </Link>
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground" aria-label={`Actions for ${r.title}`}>
                            <MoreHorizontal className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem asChild>
                            <a href={leetcodeUrl(r.slug)} target="_blank" rel="noopener noreferrer">
                              <ExternalLink /> Open on LeetCode
                            </a>
                          </DropdownMenuItem>
                          <DropdownMenuItem disabled={busy} onSelect={() => void runBulk([r.submissionId], "reset")}>
                            <RotateCcw /> Reset progress
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            disabled={busy}
                            className="text-destructive focus:text-destructive"
                            onSelect={() => setConfirmRemove({ ids: [r.submissionId], label: r.title })}
                          >
                            <Trash2 /> Remove from library
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={confirmRemove !== null} onOpenChange={(open) => !open && setConfirmRemove(null)}>
        <DialogContent
          title={confirmRemove ? `Remove ${confirmRemove.label}?` : "Remove from library?"}
          description="Review history, notes, and saved code for removed problems are deleted permanently."
        >
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline" autoFocus>Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => confirmRemove && void runBulk(confirmRemove.ids, "remove")}
            >
              Remove
            </Button>
          </div>
        </DialogContent>
      </Dialog>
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
  );
}
