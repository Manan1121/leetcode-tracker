import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { StatusChip } from "@/components/shared/memory-status";
import { Meter } from "@/components/shared/meter";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/core/dates";
import { SOLID_COUNT } from "@/lib/core/patterns";
import { getPatterns } from "@/server/patterns";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Patterns" };

export default async function PatternsPage() {
  const { patterns, interviewDate } = await getPatterns(await requireUser());
  const when = interviewDate ? `on ${formatDay(interviewDate)}` : "today";

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1>Patterns</h1>
          <p className="max-w-[60ch] text-muted-foreground">
            Most interview problems are one of these in disguise. A pattern is solid once you&apos;re likely to remember {SOLID_COUNT} of its problems {when}.
          </p>
        </div>
        <Button asChild size="lg" className="max-sm:w-full"><Link href="/patterns/spot">Spot the pattern</Link></Button>
      </header>
      <ul className="panel divide-y overflow-hidden">
        {patterns.map((p) => (
          <li key={p.id}>
            <Link href={`/patterns/${p.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted focus-visible:-outline-offset-2 sm:grid-cols-[1fr_7rem_13rem_auto] sm:px-5">
              <span className="font-semibold">{p.name}</span>
              <span className="justify-self-end sm:justify-self-start"><StatusChip status={p.status} /></span>
              <Meter value={p.catalogSolved} max={p.catalogTotal} label={`${p.catalogSolved} of ${p.catalogTotal} solved`} className="col-span-2 sm:col-span-1" />
              <ChevronRight aria-hidden className="size-4 text-muted-foreground max-sm:hidden" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
