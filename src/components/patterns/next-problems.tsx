"use client";

import { ExternalLink } from "lucide-react";
import { Difficulty } from "@/components/shared/difficulty";
import { useCommands } from "@/components/shell/command";
import { Button } from "@/components/ui/button";
import { leetcodeUrl } from "@/lib/client";

export function NextProblems({ problems }: { problems: { slug: string; title: string; difficulty: number }[] }) {
  const { logSolve } = useCommands();
  return (
    <ul className="panel divide-y overflow-hidden">
      {problems.map((p) => (
        <li key={p.slug} className="flex items-center gap-2 py-2 pl-4 pr-2">
          <div className="min-w-0 flex-1">
            <a href={leetcodeUrl(p.slug)} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">
              {/* A no-break space keeps the icon with the last word. */}
              {p.title}&nbsp;<ExternalLink aria-hidden className="mb-0.5 inline size-3.5 text-muted-foreground" />
              <span className="sr-only">on LeetCode</span>
            </a>
            <Difficulty level={p.difficulty} className="flex" />
          </div>
          <Button variant="ghost" size="sm" aria-label={`Log ${p.title}`} onClick={() => logSolve({ slug: p.slug, title: p.title })}>Log it</Button>
        </li>
      ))}
    </ul>
  );
}
