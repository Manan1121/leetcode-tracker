import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NextProblems } from "@/components/patterns/next-problems";
import { CodeBlock } from "@/components/shared/code-block";
import { Difficulty } from "@/components/shared/difficulty";
import { RecallBar, StatusChip } from "@/components/shared/memory-status";
import { Button } from "@/components/ui/button";
import { GUIDES } from "@/data/pattern-guides";
import { PATTERNS } from "@/lib/core/patterns";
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
  const { readiness, problems, next } = await getPattern(user, pattern.id);

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <Link href="/patterns" className="link inline-block py-1 text-sm">All patterns</Link>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1>{pattern.name}</h1>
          <StatusChip status={readiness.status} />
        </div>
        <p className="max-w-[60ch] text-lg">{guide.idea}</p>
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-10">
          <section className="space-y-3">
            <h2>Think of it when</h2>
            <ul className="max-w-[60ch] list-disc space-y-1.5 pl-5 marker:text-brand">
              {guide.cues.map((cue) => <li key={cue}>{cue}</li>)}
            </ul>
          </section>
          <section className="space-y-3">
            <h2>The shape of the code</h2>
            <CodeBlock code={guide.template} language="python" />
            <p className="text-sm text-muted-foreground">{guide.cost}</p>
          </section>
          <section className="space-y-3">
            <h2>Where it goes wrong</h2>
            <ul className="max-w-[60ch] list-disc space-y-1.5 pl-5 marker:text-muted-foreground">
              {guide.traps.map((trap) => <li key={trap}>{trap}</li>)}
            </ul>
          </section>
        </div>

        <aside className="min-w-0 space-y-8">
          <section className="space-y-3">
            <h2>Your problems</h2>
            {problems.length === 0 ? (
              <p className="text-muted-foreground">None yet. Start with the first one below.</p>
            ) : (
              <>
                <ul className="panel divide-y overflow-hidden">
                  {problems.map((p) => (
                    <li key={p.slug}>
                      <Link href={`/library/${p.slug}`} className="block space-y-1 px-4 py-2.5 hover:bg-muted focus-visible:-outline-offset-2">
                        <span className="block font-medium">{p.title}</span>
                        <span className="flex items-center gap-4"><Difficulty level={p.difficulty} /><RecallBar recall={p.recall} /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Button asChild variant="outline" className="w-full"><Link href={`/review?pattern=${pattern.id}`}>Review this pattern</Link></Button>
              </>
            )}
          </section>
          {next.length > 0 && (
            <section className="space-y-3">
              <h2>Solve next</h2>
              <NextProblems problems={next} />
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
