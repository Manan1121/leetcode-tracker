"use client";

import Link from "next/link";
import { Check, ExternalLink, X } from "lucide-react";
import { Difficulty } from "@/components/shared/difficulty";
import { useCommands } from "@/components/shell/command";
import { Button } from "@/components/ui/button";
import { leetcodeUrl } from "@/lib/client";

export interface RowProblem {
  slug: string;
  title: string;
  difficulty: number;
  paidOnly: boolean;
}

/** Problems from a study list, solved or not. */
export function ProblemRows({ problems, solved, onRemove }: { problems: RowProblem[]; solved: ReadonlySet<string>; onRemove?: (problem: RowProblem) => void }) {
  const { logSolve } = useCommands();
  return (
    <ul className="divide-y border-t">
      {problems.map((p) => {
        const isSolved = solved.has(p.slug);
        return (
          <li key={p.slug} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 sm:flex-nowrap sm:px-5">
            <div className="flex min-w-0 flex-1 basis-full items-start gap-3 sm:basis-0">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center">
                {isSolved ? <Check aria-hidden className="size-5" /> : <span aria-hidden className="size-3 rounded-full border border-input" />}
                <span className="sr-only">{isSolved ? "Solved" : "Not solved"}</span>
              </span>
              <span className="min-w-0 break-words">
                {isSolved ? <Link href={`/library/${p.slug}`} className="hover:underline">{p.title}</Link> : p.title}
              </span>
            </div>
            <div className="flex flex-1 items-center gap-1 pl-8 sm:flex-none sm:pl-0">
              <Difficulty level={p.difficulty} className="sm:w-24" />
              {p.paidOnly && <span className="text-sm text-muted-foreground">Premium</span>}
              <Button asChild variant="ghost" size="icon" className="ml-auto size-9">
                <a href={leetcodeUrl(p.slug)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${p.title} on LeetCode`} title="Open on LeetCode">
                  <ExternalLink />
                </a>
              </Button>
              <Button variant="ghost" size="sm" aria-label={isSolved ? `Log ${p.title} again` : `Log ${p.title}`} onClick={() => logSolve({ slug: p.slug, title: p.title })}>
                {isSolved ? "Log again" : "Log it"}
              </Button>
              {onRemove && (
                <Button variant="ghost" size="icon" className="size-9" aria-label={`Remove ${p.title} from this list`} title="Remove from this list" onClick={() => onRemove(p)}>
                  <X />
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
