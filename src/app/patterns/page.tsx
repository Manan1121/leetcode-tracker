import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SolidPips, StatusChip } from "@/components/shared/memory-status";
import { Meter } from "@/components/shared/meter";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/core/dates";
import { SOLID_COUNT, type PatternId } from "@/lib/core/patterns";
import { getPatterns } from "@/server/patterns";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Patterns" };

const STAGES: { title: string; ids: PatternId[] }[] = [
  { title: "Foundations", ids: ["arrays-hashing", "two-pointers", "sliding-window", "stack"] },
  { title: "Search, lists & intervals", ids: ["binary-search", "linked-list", "intervals", "greedy"] },
  { title: "Trees, heaps & backtracking", ids: ["trees", "heap", "backtracking", "tries"] },
  { title: "Graphs, dynamic programming & math", ids: ["graphs", "dp-1d", "dp-2d", "advanced-graphs", "bit-manipulation", "math-geometry"] },
];

export default async function PatternsPage() {
  const { patterns, interviewDate, recommendedPattern } = await getPatterns(await requireUser());
  const byId = new Map(patterns.map((p) => [p.id, p]));
  const solidCount = patterns.filter((p) => p.status === "solid").length;
  const when = interviewDate ? `on ${formatDay(interviewDate)}` : "today";

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1>Patterns</h1>
          <p className="max-w-[60ch] text-muted-foreground">
            {solidCount} of {patterns.length} solid {when}. A pattern counts as solid once you&apos;re likely to remember {SOLID_COUNT} of its problems for a week or more.
          </p>
        </div>
        <Button asChild size="lg" className="max-sm:w-full"><Link href="/patterns/spot">Spot the pattern</Link></Button>
      </header>

      <div className="space-y-6">
        {STAGES.map((stage) => (
          <section key={stage.title} className="space-y-2.5">
            <h2 className="text-base text-muted-foreground">{stage.title}</h2>
            <ul className="panel divide-y overflow-hidden">
              {stage.ids.map((id) => {
                const p = byId.get(id)!;
                const isNext = id === recommendedPattern;
                return (
                  <li key={p.id}>
                    <Link
                      href={`/patterns/${p.id}`}
                      className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 px-4 py-3 hover:bg-muted focus-visible:-outline-offset-2 sm:grid-cols-[minmax(0,1fr)_auto_8.5rem_11rem_auto] sm:px-5"
                    >
                      <span className="flex flex-wrap items-center gap-2 font-semibold">
                        {p.name}
                        {isNext && (
                          <span className="rounded-sm bg-brand-wash px-1.5 py-0.5 text-xs font-medium text-foreground">
                            Up next
                          </span>
                        )}
                      </span>
                      <SolidPips secure={p.secure} target={SOLID_COUNT} className="max-sm:hidden" />
                      <span className="justify-self-end sm:justify-self-start">
                        <StatusChip status={p.status} />
                      </span>
                      <Meter
                        value={p.catalogSolved}
                        max={p.catalogTotal}
                        label={`${p.catalogSolved} of ${p.catalogTotal} solved`}
                        className="col-span-2 sm:col-span-1"
                      />
                      <ChevronRight aria-hidden className="size-4 text-muted-foreground max-sm:hidden" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
