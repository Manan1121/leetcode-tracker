import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PatternProblems } from "@/components/patterns/pattern-problems";
import { CodeBlock } from "@/components/shared/code-block";
import { SolidPips, StatusChip } from "@/components/shared/memory-status";
import { Button } from "@/components/ui/button";
import { GUIDES } from "@/data/pattern-guides";
import { formatDay } from "@/lib/core/dates";
import { PATTERNS, SOLID_COUNT } from "@/lib/core/patterns";
import { getPattern } from "@/server/patterns";
import { requireUser } from "@/server/session";

type Props = { params: Promise<{ id: string }> };
const find = async (params: Props["params"]) => {
  const { id } = await params;
  return PATTERNS.find((p) => p.id === id);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await find(params))?.name ?? "Pattern not found" };
}

export default async function PatternPage({ params }: Props) {
  const user = await requireUser();
  const pattern = await find(params);
  if (!pattern) notFound();
  const guide = GUIDES[pattern.id];
  const { today, interviewDate, readiness, prerequisites, allProblems } = await getPattern(user, pattern.id);
  const when = interviewDate ? `on ${formatDay(interviewDate)}` : "today";

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <Link href="/patterns" className="link inline-block py-1 text-sm">All patterns</Link>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1>{pattern.name}</h1>
            <StatusChip status={readiness.status} />
          </div>
          {readiness.solved > 0 && (
            <Button asChild variant="outline">
              <Link href={`/review?pattern=${pattern.id}`}>Review weakest in pattern</Link>
            </Button>
          )}
        </div>
        <p className="max-w-[65ch] text-lg">{guide.idea}</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-2 text-foreground font-medium">
            <SolidPips secure={readiness.secure} target={SOLID_COUNT} />
            {readiness.secure} of {SOLID_COUNT} secure {when}
          </span>
          <span>{readiness.catalogSolved} of {readiness.catalogTotal} catalog problems solved</span>
          {prerequisites.length > 0 && (
            <span>
              Builds on{" "}
              {prerequisites.map((pre, i) => (
                <span key={pre.id}>
                  {i > 0 && ", "}
                  <Link href={`/patterns/${pre.id}`} className="link">{pre.name}</Link>
                </span>
              ))}
            </span>
          )}
        </div>
      </header>

      <PatternProblems problems={allProblems} today={today} />

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="panel space-y-3 p-5">
          <h2>Think of it when</h2>
          <ul className="list-disc space-y-1.5 pl-5 marker:text-brand">
            {guide.cues.map((cue) => <li key={cue}>{cue}</li>)}
          </ul>
        </section>

        <section className="panel space-y-3 p-5">
          <h2>Where it goes wrong</h2>
          <ul className="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">
            {guide.traps.map((trap) => <li key={trap}>{trap}</li>)}
          </ul>
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2>The shape of the code</h2>
          <p className="text-sm text-muted-foreground">{guide.cost}</p>
        </div>
        <CodeBlock code={guide.template} language="python" />
      </section>
    </div>
  );
}
