import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { ForgettingCurve } from "@/components/library/forgetting-curve";
import { History } from "@/components/library/history";
import { CodeEditor, NotesEditor } from "@/components/library/editors";
import { RemoveProblem } from "@/components/library/remove-problem";
import { Difficulty } from "@/components/shared/difficulty";
import { RecallBar } from "@/components/shared/memory-status";
import { Button } from "@/components/ui/button";
import { leetcodeUrl } from "@/lib/client";
import { dueText } from "@/lib/core/dates";
import { getLibraryProblem } from "@/server/library";
import { requireUser } from "@/server/session";

type Props = { params: Promise<{ slug: string }> };

async function load(params: Props["params"]) {
  const user = await requireUser();
  return getLibraryProblem(user, (await params).slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await load(params))?.title ?? "Problem not found" };
}

export default async function ProblemPage({ params }: Props) {
  const problem = await load(params);
  if (!problem) notFound();

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <Link href="/library" className="link inline-flex min-h-9 items-center text-sm">Back to library</Link>
        <h1 className="break-words">
          <span className="text-muted-foreground">{problem.number}.</span> {problem.title}
        </h1>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          <Difficulty level={problem.difficulty} />
          {problem.pattern && <Link href={`/patterns/${problem.pattern.id}`} className="link">{problem.pattern.name}</Link>}
          <span>{dueText(problem.dueDay, problem.today)}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href={`/review?slug=${problem.slug}`}>Review now</Link>
          </Button>
          <Button asChild variant="outline">
            <a href={leetcodeUrl(problem.slug)} target="_blank" rel="noopener noreferrer">Open on LeetCode <ExternalLink /></a>
          </Button>
        </div>
      </header>

      {problem.curve && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2>Forgetting curve</h2>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              Today <RecallBar recall={problem.recall} className="text-foreground" />
            </p>
          </div>
          <ForgettingCurve curve={problem.curve} recall={problem.recall} dueDay={problem.dueDay} reviews={problem.history.length} />
        </section>
      )}

      <NotesEditor submissionId={problem.submissionId} notes={problem.notes} />
      <CodeEditor submissionId={problem.submissionId} solution={problem.solution} language={problem.language} />
      <History events={problem.history} language={problem.language} />
      <RemoveProblem submissionId={problem.submissionId} title={problem.title} />
    </div>
  );
}
