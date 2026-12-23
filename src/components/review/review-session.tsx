"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, X } from "lucide-react";
import { toast } from "sonner";
import { Clock } from "@/components/shared/clock";
import { CodeBlock } from "@/components/shared/code-block";
import { Difficulty } from "@/components/shared/difficulty";
import { GradeButtons } from "@/components/shared/grade-buttons";
import { MistakeChips } from "@/components/shared/mistake-chips";
import { Notes } from "@/components/shared/notes";
import { Button } from "@/components/ui/button";
import { api, errorText, leetcodeUrl, plural } from "@/lib/client";
import { suggestGrade, type Grade } from "@/lib/core/memory";
import { mistakeLabel } from "@/lib/core/mistakes";
import type { SessionCard } from "@/server/today";

interface Done {
  card: SessionCard;
  grade: Grade;
  interval: number;
  reviewId: string;
}

export function ReviewSession({ initialCards, exitTo }: { initialCards: SessionCard[]; exitTo: string }) {
  const router = useRouter();
  // Fixed for the session: refreshing server data must not reshuffle the queue.
  const [queue, setQueue] = useState(initialCards);
  const [done, setDone] = useState<Done[]>([]);
  const total = queue.length + done.length;
  const card = queue[0];

  const finish = useCallback((entry: Done) => {
    setQueue((q) => q.slice(1));
    setDone((d) => [...d, entry]);
  }, []);

  const undo = async () => {
    const last = done[done.length - 1];
    try {
      await api(`/api/reviews/${last.reviewId}?undo`, { method: "DELETE" });
      setDone((d) => d.slice(0, -1));
      setQueue((q) => [last.card, ...q]);
    } catch (error) {
      toast.error(errorText(error));
    }
  };
  const leave = () => {
    router.push(exitTo);
    router.refresh();
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-10 flex items-center gap-4">
        <button onClick={leave} aria-label="Leave review" className="grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
          <X className="size-5" />
        </button>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done.length}>
          <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${total ? (done.length / total) * 100 : 0}%` }} />
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">{done.length} of {total}</span>
        {done.length > 0 && <Button size="sm" variant="ghost" onClick={() => void undo()}>Undo</Button>}
      </div>

      {card ? (
        <Card key={card.submissionId} card={card} onDone={finish} onSkip={queue.length > 1 ? () => setQueue((q) => [...q.slice(1), q[0]]) : undefined} />
      ) : (
        <Summary done={done} onLeave={leave} />
      )}
    </div>
  );
}

/** Below this, the timer clearly wasn't measuring a real solve. */
const MIN_TIMED = 3;

function Card({ card, onDone, onSkip }: { card: SessionCard; onDone: (entry: Done) => void; onSkip?: () => void }) {
  const [mode, setMode] = useState(card.kind);
  const [startedAt] = useState(() => Date.now());
  const [seconds, setSeconds] = useState(0);
  const [revealedAt, setRevealedAt] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const revealed = revealedAt !== null;
  const answer = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (revealed) return;
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [revealed, startedAt]);

  const minutes = Math.max(1, Math.round(((revealedAt ?? startedAt) - startedAt) / 60_000));

  const reveal = useCallback(() => {
    setRevealedAt((at) => at ?? Date.now());
    requestAnimationFrame(() => answer.current?.focus());
  }, []);

  const grade = useCallback(
    async (value: Grade) => {
      if (saving) return;
      setSaving(true);
      try {
        const saved = await api<{ reviewId: string; interval: number }>("/api/reviews", {
          body: { submissionId: card.submissionId, grade: value, kind: mode, minutes: Math.min(minutes, 600), mistakes },
        });
        onDone({ card, grade: value, ...saved });
      } catch (error) {
        toast.error(errorText(error));
        setSaving(false);
      }
    },
    [saving, card, mode, minutes, mistakes, onDone]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      // Typing in the finder or a form must never grade the card behind it.
      if ((e.target as HTMLElement).closest("input, textarea, select, [role=dialog]")) return;
      const onControl = (e.target as HTMLElement).closest("button, a, input, textarea, select, summary");
      if (!revealed && e.key === " " && !onControl) {
        e.preventDefault();
        reveal();
      } else if (revealed && ["1", "2", "3", "4"].includes(e.key)) {
        void grade(Number(e.key) as Grade);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealed, reveal, grade]);

  return (
    <article className="space-y-8">
      <header className="space-y-3">
        <h1>{card.title}</h1>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Difficulty level={card.difficulty} />
          <a href={leetcodeUrl(card.slug)} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1.5 text-sm">
            Open on LeetCode <ExternalLink className="size-3.5" />
          </a>
          <span className="ml-auto text-sm text-muted-foreground" aria-label="Time on this problem"><Clock seconds={seconds} /></span>
        </div>
      </header>

      {!revealed ? (
        <>
          {mode === "recall" ? (
            <div className="space-y-3 text-lg">
              <p>Without looking anything up, say out loud:</p>
              <ul className="list-disc space-y-1 pl-6">
                <li>which pattern this is, and what gives it away</li>
                <li>the approach, step by step</li>
                <li>its time and space complexity</li>
              </ul>
            </div>
          ) : (
            <div className="space-y-3 text-lg">
              <p className="max-w-[55ch]">Solve it from scratch on LeetCode, as if someone were watching. Come back when it&apos;s accepted or you&apos;re stuck.</p>
              {card.pastMistakes.length > 0 && (
                <p className="text-base text-muted-foreground">Last time this caught you: {card.pastMistakes.map((m) => mistakeLabel(m).toLowerCase()).join(", ")}.</p>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button size="lg" onClick={reveal} className="max-sm:w-full">
              {mode === "recall" ? "Check my answer" : "I'm done"}
              <kbd className="hidden font-sans text-sm font-normal opacity-75 md:inline">Space</kbd>
            </Button>
            <Button variant="ghost" onClick={() => setMode(mode === "recall" ? "resolve" : "recall")}>
              {mode === "recall" ? "Code it instead" : "Just recall it"}
            </Button>
            {onSkip && <Button variant="ghost" onClick={onSkip}>Do this later</Button>}
          </div>
        </>
      ) : (
        <>
          <section className="space-y-5">
            <h2 ref={answer} tabIndex={-1} className="outline-none">{card.pattern ?? "Your notes"}</h2>
            {card.notes ? <Notes text={card.notes} /> : !card.solution && (
              <p className="max-w-[60ch] text-muted-foreground">
                You haven&apos;t saved notes for this one. <Link href={`/library/${card.slug}`} className="link">Add the key idea</Link> to check yourself against next time.
              </p>
            )}
            {card.solution && (
              <details open={!card.notes}>
                <summary className="mb-3 cursor-pointer font-medium">Your last solution</summary>
                <CodeBlock code={card.solution} language={card.language} />
              </details>
            )}
          </section>
          <MistakeChips value={mistakes} onChange={setMistakes} />
          <section className="sticky bottom-0 -mx-4 border-t bg-background px-4 pb-4 pt-4 sm:mx-0 sm:px-0">
            <p className="mb-4 font-semibold">How well did you know it?</p>
            <GradeButtons
              intervals={card.intervals}
              suggested={mode === "resolve" && minutes >= MIN_TIMED ? suggestGrade(minutes, card.difficulty, mistakes.length) : undefined}
              onGrade={(g) => void grade(g)}
              disabled={saving}
              label="How well did you know it?"
            />
            <p className="mt-2 hidden text-sm text-muted-foreground md:block">Keys 1 to 4 work too.</p>
          </section>
        </>
      )}
    </article>
  );
}

function Summary({ done, onLeave }: { done: Done[]; onLeave: () => void }) {
  if (done.length === 0) {
    return (
      <div className="space-y-4">
        <h1>No reviews waiting</h1>
        <p className="max-w-[55ch] text-muted-foreground">Problems show up here as you&apos;re about to forget them. Until then, a new one is the best use of your time.</p>
        <Button onClick={onLeave}>See today&apos;s plan</Button>
      </div>
    );
  }
  const knew = done.filter((d) => d.grade > 1).length;
  return (
    <div className="space-y-6">
      <h1>{knew === done.length ? `You remembered all ${done.length}` : `You remembered ${knew} of ${done.length}`}</h1>
      <ul className="panel divide-y">
        {done.map(({ card, grade, interval, reviewId }) => (
          <li key={reviewId} className="flex items-center gap-3 px-4 py-3">
            <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${grade === 1 ? "bg-forgot" : grade === 2 ? "bg-shaky" : "bg-solid"}`} />
            <span className="min-w-0 flex-1 truncate font-medium">{card.title}</span>
            <span className="text-sm text-muted-foreground">again in {plural(interval, "day")}</span>
          </li>
        ))}
      </ul>
      <Button size="lg" onClick={onLeave} autoFocus>Finish</Button>
    </div>
  );
}
