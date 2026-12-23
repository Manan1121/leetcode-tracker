"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { patternName, type PatternId } from "@/lib/core/patterns";
import { makeRound, type Question } from "@/lib/core/spot";
import { cn } from "@/lib/utils";

const ROUND = 10;
const key = (userId: string) => `spot-missed:${userId}`;

// Only a convenience, so a browser that blocks storage just loses the repeats.
function readMissed(userId: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key(userId)) ?? "[]");
    return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}
function saveMissed(userId: string, slug: string, right: boolean) {
  try {
    const rest = readMissed(userId).filter((s) => s !== slug);
    localStorage.setItem(key(userId), JSON.stringify(right ? rest : [...rest, slug]));
  } catch {}
}

export function SpotDrill({ userId }: { userId: string }) {
  const [round, setRound] = useState<Question[] | null>(null);
  const [answers, setAnswers] = useState<PatternId[]>([]);
  const [position, setPosition] = useState(0);
  const next = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const start = useCallback(() => {
    setRound(makeRound(ROUND, readMissed(userId)));
    setAnswers([]);
    setPosition(0);
  }, [userId]);
  // Random, so it can only be chosen in the browser.
  useEffect(start, [start]);

  const question = round?.[position];
  const chosen = answers[position];

  const answer = useCallback(
    (id: PatternId) => {
      if (!question || chosen) return;
      saveMissed(userId, question.prompt.slug, id === question.answer);
      setAnswers((all) => [...all, id]);
    },
    [question, chosen, userId]
  );

  useEffect(() => {
    if (chosen) next.current?.focus();
  }, [chosen]);
  useEffect(() => {
    if (position > 0) heading.current?.focus();
  }, [position]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("input, textarea, select, [role=dialog]")) return;
      const option = question?.options[Number(e.key) - 1];
      if (option) answer(option);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [question, answer]);

  if (!round) return <div aria-busy className="min-h-96" />;

  if (!question) {
    const missed = round.filter((q, i) => answers[i] !== q.answer);
    return (
      <div className="max-w-2xl space-y-8">
        <header className="space-y-2">
          <h1 ref={heading} tabIndex={-1} className="outline-none">{round.length - missed.length} of {round.length} spotted</h1>
          <p className="text-muted-foreground">
            {missed.length === 0 ? "Every one. Try another round to see different problems." : "The ones you missed will come back in later rounds."}
          </p>
        </header>
        {missed.length > 0 && (
          <ul className="panel divide-y">
            {missed.map((q) => (
              <li key={q.prompt.slug} className="space-y-1 px-4 py-3 sm:px-5">
                <p>{q.prompt.text}</p>
                <p className="text-sm text-muted-foreground">
                  <Link href={`/patterns/${q.answer}`} className="link">{patternName(q.answer)}</Link>. {q.prompt.why}
                </p>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-2">
          <Button size="lg" onClick={start}>Another round</Button>
          <Button asChild size="lg" variant="outline"><Link href="/patterns">Back to patterns</Link></Button>
        </div>
      </div>
    );
  }

  const right = chosen === question.answer;
  return (
    <div className="max-w-2xl space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/patterns" className="link text-sm">Leave</Link>
        <div role="progressbar" aria-label="Round progress" aria-valuemin={0} aria-valuemax={round.length} aria-valuenow={answers.length} className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-brand transition-[width]" style={{ width: `${(answers.length / round.length) * 100}%` }} />
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">{position + 1} of {round.length}</span>
      </div>

      <div className="space-y-2">
        <p className="text-muted-foreground">Which pattern would you reach for?</p>
        <h1 ref={heading} tabIndex={-1} className="text-2xl leading-snug outline-none sm:text-3xl">{question.prompt.text}</h1>
      </div>

      <div role="group" aria-label="Patterns" className="grid gap-2 sm:grid-cols-2">
        {question.options.map((id, i) => {
          const isAnswer = id === question.answer;
          return (
            <button
              key={id}
              type="button"
              aria-disabled={!!chosen}
              onClick={() => answer(id)}
              className={cn(
                "flex min-h-14 items-center gap-3 rounded-lg border border-input/60 bg-card px-4 text-left font-semibold",
                !chosen && "hover:border-brand hover:bg-accent",
                chosen && isAnswer && "border-solid bg-solid-wash",
                chosen === id && !isAnswer && "border-forgot bg-forgot-wash",
                chosen && !isAnswer && chosen !== id && "opacity-60"
              )}
            >
              <kbd className="hidden w-3 font-sans text-sm font-normal text-muted-foreground md:inline">{i + 1}</kbd>
              <span className="flex-1">{patternName(id)}</span>
              {chosen && isAnswer && <Check aria-label="Correct answer" className="size-5 text-solid" />}
              {chosen === id && !isAnswer && <X aria-label="Your answer" className="size-5 text-forgot" />}
            </button>
          );
        })}
      </div>

      <div role="status" className="min-h-32">
        {chosen && (
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="font-semibold">{right ? "Yes" : `Not this time. It's ${patternName(question.answer).toLowerCase()}`}: {question.title}</p>
              <p className="max-w-[60ch]">{question.prompt.why}</p>
            </div>
            <Button ref={next} size="lg" onClick={() => setPosition((p) => p + 1)}>{position + 1 === round.length ? "See how you did" : "Next"}</Button>
          </div>
        )}
      </div>
    </div>
  );
}
