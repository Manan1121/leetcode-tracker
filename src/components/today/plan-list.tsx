"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Difficulty } from "@/components/shared/difficulty";
import { useCommands } from "@/components/shell/command";
import { Button } from "@/components/ui/button";
import { leetcodeUrl, plural } from "@/lib/client";
import { cn } from "@/lib/utils";
import type { TodayItem } from "@/server/today";

export function PlanList({ items, deferred, extra }: { items: TodayItem[]; deferred: number; extra: number }) {
  const { logSolve } = useCommands();
  const reviews = items.filter((i) => i.kind !== "new");
  const news = items.filter((i) => i.kind === "new");
  const reviewMinutes = reviews.reduce((sum, i) => sum + i.minutes, 0);
  const newMinutes = news.reduce((sum, i) => sum + i.minutes, 0);

  return (
    <div className="space-y-8">
      {reviews.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-2.5">
              <h2>Review</h2>
              <span className="text-sm text-muted-foreground">
                {plural(reviews.length, "problem")} · {reviewMinutes} min
              </span>
            </div>
            <Button asChild size="lg" className="max-sm:w-full">
              <Link href={extra ? `/review?extra=${extra}` : "/review"}>
                Start {reviews.length === 1 ? "review" : `all ${reviews.length}`}
              </Link>
            </Button>
          </div>

          <ul className="panel divide-y">
            {reviews.map((item) => (
              <li key={item.key} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <Link href={`/library/${item.slug}`} className="font-semibold hover:underline">
                    {item.title}
                  </Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
                    <Difficulty level={item.difficulty} />
                    <span>·</span>
                    <span className={cn(item.kind === "resolve" && "font-medium text-shaky")}>
                      {item.kind === "recall" ? "Quick recall" : "Solve again"} ({item.minutes}m)
                    </span>
                  </div>
                </div>
                <Button asChild size="sm" variant="ghost" className="h-8 shrink-0">
                  <Link href={`/review?slug=${item.slug}&kind=${item.kind}`} aria-label={`Review ${item.title}`}>
                    Review
                  </Link>
                </Button>
              </li>
            ))}
          </ul>

          {deferred > 0 && (
            <p className="text-sm text-muted-foreground">
              {plural(deferred, "more review")} deferred to fit your daily budget.{" "}
              <Link href="/review?all=1" className="link">Review all due now</Link>
            </p>
          )}
        </section>
      )}

      {news.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline gap-2.5">
            <h2>New</h2>
            <span className="text-sm text-muted-foreground">
              {plural(news.length, "problem")} · {newMinutes} min
            </span>
          </div>

          <ul className="panel divide-y">
            {news.map((item) => (
              <li key={item.key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:flex-nowrap sm:px-5">
                <div className="min-w-0">
                  <a href={leetcodeUrl(item.slug)} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline">
                    {item.title}
                  </a>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
                    <Difficulty level={item.difficulty} />
                    {item.pattern && (
                      <>
                        <span>·</span>
                        <span>{item.pattern}</span>
                      </>
                    )}
                    <span>·</span>
                    <span>~{item.minutes}m</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 max-sm:w-full">
                  <Button asChild size="sm" variant={reviews.length === 0 ? "default" : "outline"} className="h-8 max-sm:flex-1">
                    <a href={leetcodeUrl(item.slug)} target="_blank" rel="noopener noreferrer">
                      Solve <ExternalLink className="size-3.5" />
                    </a>
                  </Button>
                  <Button size="sm" variant="ghost" className="h-8" onClick={() => logSolve({ slug: item.slug, title: item.title })}>
                    Log
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
