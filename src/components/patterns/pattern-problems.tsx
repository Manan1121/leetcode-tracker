"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ExternalLink } from "lucide-react";
import { Segmented } from "@/components/library/segmented";
import { Difficulty } from "@/components/shared/difficulty";
import { RecallBar } from "@/components/shared/memory-status";
import { useCommands } from "@/components/shell/command";
import { Button } from "@/components/ui/button";
import { leetcodeUrl, plural } from "@/lib/client";
import { dueText, type DayKey } from "@/lib/core/dates";
import type { PatternProblemRow } from "@/server/patterns";

type Filter = "all" | "todo" | "solved";

export function PatternProblems({ problems, today }: { problems: PatternProblemRow[]; today: DayKey }) {
  const { logSolve } = useCommands();
  const [filter, setFilter] = useState<Filter>("all");

  const solvedCount = problems.filter((p) => p.solved).length;
  const todoCount = problems.length - solvedCount;
  const shown = problems.filter((p) => (filter === "all" ? true : filter === "solved" ? p.solved : !p.solved));

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2>Problems in this pattern</h2>
          <p className="text-sm text-muted-foreground">
            {solvedCount} of {plural(problems.length, "problem")} solved · Blind 75 core problems listed first
          </p>
        </div>
        {solvedCount > 0 && todoCount > 0 && (
          <Segmented
            label="Filter problems"
            value={filter}
            onChange={setFilter}
            options={[
              ["all", `All (${problems.length})`],
              ["todo", `To solve (${todoCount})`],
              ["solved", `Solved (${solvedCount})`],
            ]}
          />
        )}
      </div>

      <ul className="panel divide-y overflow-hidden">
        {shown.map((p) => (
          <li
            key={p.slug}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-5"
          >
            <span className="w-10 shrink-0 text-sm tabular-nums text-muted-foreground">{p.id}</span>

            <div className="min-w-0 flex-1 basis-48">
              <div className="flex flex-wrap items-center gap-2">
                {p.solved ? (
                  <Link href={`/library/${p.slug}`} className="font-semibold hover:underline">
                    {p.title}
                  </Link>
                ) : (
                  <a
                    href={leetcodeUrl(p.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold hover:underline"
                  >
                    {p.title}&nbsp;<ExternalLink aria-hidden className="mb-0.5 inline size-3.5 text-muted-foreground" />
                    <span className="sr-only">on LeetCode</span>
                  </a>
                )}
                {p.core && (
                  <span className="rounded-sm bg-brand-wash px-1.5 py-0.5 text-xs font-medium text-foreground">
                    Blind 75
                  </span>
                )}
                {p.paidOnly && (
                  <span className="rounded-sm bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                    Premium
                  </span>
                )}
              </div>

              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <Difficulty level={p.difficulty} />
                {p.solved && p.recall !== null && (
                  <>
                    <RecallBar recall={p.recall} className="text-foreground" />
                    {p.dueDay && <span>{dueText(p.dueDay, today)}</span>}
                  </>
                )}
              </div>
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              {p.solved ? (
                <>
                  <span className="mr-1 hidden items-center gap-1 text-xs font-medium text-solid sm:inline-flex">
                    <Check aria-hidden className="size-3.5" /> Solved
                  </span>
                  <Button asChild variant="ghost" size="sm" className="h-8">
                    <Link href={`/review?slug=${p.slug}`} aria-label={`Review ${p.title}`}>
                      Review
                    </Link>
                  </Button>
                  <Button asChild variant="ghost" size="sm" className="h-8 px-2.5" title="Open on LeetCode">
                    <a href={leetcodeUrl(p.slug)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${p.title} on LeetCode`}>
                      <ExternalLink className="size-4" />
                    </a>
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild variant="outline" size="sm" className="h-8">
                    <a href={leetcodeUrl(p.slug)} target="_blank" rel="noopener noreferrer">
                      Solve <ExternalLink className="size-3.5" />
                    </a>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8"
                    aria-label={`Log ${p.title}`}
                    onClick={() => logSolve({ slug: p.slug, title: p.title })}
                  >
                    Log it
                  </Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
