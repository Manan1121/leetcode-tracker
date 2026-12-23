"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Difficulty } from "@/components/shared/difficulty";
import { useCommands } from "@/components/shell/command";
import { Button } from "@/components/ui/button";
import { leetcodeUrl, plural } from "@/lib/client";
import { cn } from "@/lib/utils";
import type { TodayItem } from "@/server/today";

const KIND = { recall: "Quick recall", resolve: "Solve again", new: "New problem" };

export function PlanList({ items, deferred, extra }: { items: TodayItem[]; deferred: number; extra: number }) {
  const { logSolve } = useCommands();
  const reviews = items.filter((i) => i.kind !== "new");
  const reviewMinutes = reviews.reduce((sum, i) => sum + i.minutes, 0);

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2>Your plan</h2>
        {reviews.length > 0 && (
          <Button asChild size="lg" className="max-sm:w-full">
            <Link href={extra ? `/review?extra=${extra}` : "/review"}>Start {plural(reviews.length, "review")}, {reviewMinutes} min</Link>
          </Button>
        )}
      </div>
      <ol className="panel divide-y">
        {items.map((item) => (
          <li key={item.key} className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-4 sm:flex-nowrap sm:px-5">
            <div className="w-12 shrink-0 leading-tight">
              <span className="block text-2xl font-bold tabular-nums">{item.minutes}</span>
              <span className="text-sm text-muted-foreground">min</span>
            </div>
            <div className={cn("min-w-0 flex-1", item.kind === "new" ? "basis-52" : "basis-0")}>
              <p className="font-semibold">
                {item.submissionId ? <Link href={`/library/${item.slug}`} className="hover:underline">{item.title}</Link> : item.title}
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{KIND[item.kind]}</span>
                <Difficulty level={item.difficulty} />
                <span>{item.why}</span>
              </p>
            </div>
            {item.kind !== "new" && (
              <Button asChild size="sm" variant="ghost" className="h-9">
                <Link href={`/review?slug=${item.slug}&kind=${item.kind}`} aria-label={`Review ${item.title}`}>Review</Link>
              </Button>
            )}
            {item.kind === "new" && (
              <div className="flex gap-2 max-sm:w-full">
                <Button asChild size="sm" variant={reviews.length ? "outline" : "default"} className="h-9 max-sm:flex-1">
                  <a href={leetcodeUrl(item.slug)} target="_blank" rel="noopener noreferrer">Solve on LeetCode <ExternalLink /></a>
                </Button>
                <Button size="sm" variant="outline" className="h-9" onClick={() => logSolve({ slug: item.slug, title: item.title })}>Log it</Button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {deferred > 0 && (
        <p className="mt-3 max-w-[65ch] text-sm text-muted-foreground">
          {plural(deferred, "more review is", "more reviews are")} due but {deferred === 1 ? "doesn't" : "don't"} fit today&apos;s time. {deferred === 1 ? "It" : "They"} will roll into the next few days, most fragile first.{" "}
          <Link href="/review?all=1" className="link">Review everything now</Link>
        </p>
      )}
    </section>
  );
}
