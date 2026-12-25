"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Pause, Play, X } from "lucide-react";
import { toast } from "sonner";
import { Clock } from "@/components/shared/clock";
import { CodeBlock } from "@/components/shared/code-block";
import { Difficulty } from "@/components/shared/difficulty";
import { GradeButtons } from "@/components/shared/grade-buttons";
import { MistakeChips } from "@/components/shared/mistake-chips";
import { Notes } from "@/components/shared/notes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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

  const updateCardNotes = useCallback((submissionId: string, notes: string | null) => {
    setQueue((q) => q.map((c) => (c.submissionId === submissionId ? { ...c, notes } : c)));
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
      <div className="mb-8 flex items-center gap-4">
        <button
          type="button"
          onClick={leave}
          aria-label="Leave review"
          className="grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-5" />
        </button>
        <div
          className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Session progress"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done.length}
        >
          <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${total ? (done.length / total) * 100 : 0}%` }} />
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">{done.length} of {total}</span>
        {done.length > 0 && <Button size="sm" variant="ghost" onClick={() => void undo()}>Undo</Button>}
      </div>

      {card ? (
        <Card
          key={card.submissionId}
          card={card}
          onDone={finish}
          onNotesSaved={(notes) => updateCardNotes(card.submissionId, notes)}
          onSkip={queue.length > 1 ? () => setQueue((q) => [...q.slice(1), q[0]]) : undefined}
        />
      ) : (
        <Summary done={done} onLeave={leave} />
      )}
    </div>
  );
}

/** Below this, the timer clearly wasn't measuring a real solve. */
const MIN_TIMED = 3;

function Card({
  card,
  onDone,
  onNotesSaved,
  onSkip,
}: {
  card: SessionCard;
  onDone: (entry: Done) => void;
  onNotesSaved: (notes: string | null) => void;
  onSkip?: () => void;
}) {
  const [mode, setMode] = useState(card.kind);
  const [seconds, setSeconds] = useState(0);
  const [paused, setPaused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [minutes, setMinutes] = useState(1);
  const [mistakes, setMistakes] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const [notes, setNotes] = useState(card.notes);
  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);

  const answer = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (revealed || paused) return;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      // Clamp long gaps so laptop sleep doesn't inflate study time.
      const delta = Math.max(0, Math.min(5, Math.round((now - last) / 1000)));
      last = now;
      if (mode === "recall" && document.visibilityState !== "visible") return;
      setSeconds((s) => s + delta);
    }, 1000);
    return () => clearInterval(timer);
  }, [revealed, paused, mode]);

  const reveal = useCallback(() => {
    setRevealed((was) => {
      if (!was) {
        setMinutes(Math.min(600, Math.max(1, Math.round(seconds / 60))));
        requestAnimationFrame(() => answer.current?.focus());
      }
      return true;
    });
  }, [seconds]);

  const saveNotes = async () => {
    if (noteDraft === null || savingNote) return;
    setSavingNote(true);
    const cleaned = noteDraft.trim() ? noteDraft : null;
    try {
      await api(`/api/submissions/${card.submissionId}`, { method: "PATCH", body: { notes: cleaned } });
      setNotes(cleaned);
      onNotesSaved(cleaned);
      setNoteDraft(null);
      toast.success("Notes saved");
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSavingNote(false);
    }
  };

  const grade = useCallback(
    async (value: Grade) => {
      if (saving) return;
      setSaving(true);
      try {
        const clampedMinutes = Math.min(600, Math.max(1, Math.round(minutes) || 1));
        const saved = await api<{ reviewId: string; interval: number }>("/api/reviews", {
          body: { submissionId: card.submissionId, grade: value, kind: mode, minutes: clampedMinutes, mistakes },
        });
        onDone({ card: { ...card, notes }, grade: value, ...saved });
      } catch (error) {
        toast.error(errorText(error));
        setSaving(false);
      }
    },
    [saving, card, notes, mode, minutes, mistakes, onDone]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      // Typing in the finder, note editor, or minutes input must never grade the card behind it.
      if ((e.target as HTMLElement).closest("input, textarea, select, [role=dialog]")) return;
      const onControl = (e.target as HTMLElement).closest("button, a, input, textarea, select, summary");
      if (!revealed && e.key === " " && !onControl) {
        e.preventDefault();
        reveal();
      } else if (revealed && noteDraft === null && ["1", "2", "3", "4"].includes(e.key)) {
        void grade(Number(e.key) as Grade);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealed, noteDraft, reveal, grade]);

  return (
    <article className="panel space-y-7 p-5 sm:p-8">
      <header className="space-y-3 border-b pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <span>{mode === "recall" ? "Quick recall" : "Full re-solve"}</span>
          <span className="inline-flex items-center gap-1.5 font-normal normal-case tracking-normal">
            <span aria-label="Time on this problem" className="text-sm text-foreground">
              <Clock seconds={seconds} />
            </span>
            {!revealed && (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? "Resume timer" : "Pause timer"}
                title={paused ? "Resume timer" : "Pause timer"}
                className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
              </button>
            )}
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl">
          <span className="text-muted-foreground">{card.number}.</span> {card.title}
        </h1>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Difficulty level={card.difficulty} />
          <a href={leetcodeUrl(card.slug)} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1.5 text-sm">
            Open on LeetCode <ExternalLink className="size-3.5" />
          </a>
        </div>
      </header>

      {!revealed ? (
        <div className="space-y-6">
          {mode === "recall" ? (
            <div className="space-y-3 text-base sm:text-lg">
              <p className="font-medium">Without looking anything up, walk through:</p>
              <ul className="list-disc space-y-1.5 pl-6 text-muted-foreground">
                <li>which pattern this is, and what cue gives it away</li>
                <li>the algorithm and edge cases, step by step</li>
                <li>its time and space complexity</li>
              </ul>
            </div>
          ) : (
            <div className="space-y-3 text-base sm:text-lg">
              <p className="max-w-[55ch]">Solve it from scratch on LeetCode, as if someone were watching. Come back when it&apos;s accepted or you&apos;re stuck.</p>
              {card.pastMistakes.length > 0 && (
                <p className="rounded-lg bg-shaky-wash px-3.5 py-2.5 text-sm text-shaky">
                  Watch out for what caught you before: <span className="font-semibold">{card.pastMistakes.map((m) => mistakeLabel(m).toLowerCase()).join(", ")}</span>.
                </p>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Button size="lg" onClick={reveal} className="max-sm:w-full">
              {mode === "recall" ? "Reveal answer" : "I'm done"}
              <kbd className="hidden font-sans text-sm font-normal opacity-75 md:inline">Space</kbd>
            </Button>
            <Button variant="ghost" onClick={() => setMode(mode === "recall" ? "resolve" : "recall")}>
              {mode === "recall" ? "Code it instead" : "Just recall it"}
            </Button>
            {onSkip && <Button variant="ghost" onClick={onSkip}>Do this later</Button>}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 ref={answer} tabIndex={-1} className="outline-none">
                {card.pattern ?? "Key idea"}
              </h2>
              {noteDraft === null && (
                <Button variant="ghost" size="sm" className="h-8" onClick={() => setNoteDraft(notes ?? "")}>
                  {notes ? "Edit notes" : "Add key idea"}
                </Button>
              )}
            </div>

            {noteDraft !== null ? (
              <div className="space-y-2.5">
                <Textarea
                  autoFocus
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault();
                      void saveNotes();
                    }
                  }}
                  placeholder="Write down the insight, invariant, or complexity so future recalls take seconds…"
                  aria-label="Key idea notes (Markdown supported)"
                  maxLength={20_000}
                  className="min-h-28"
                />
                <div className="flex items-center gap-2">
                  <Button size="sm" disabled={savingNote} onClick={() => void saveNotes()}>
                    Save notes
                  </Button>
                  <Button size="sm" variant="ghost" disabled={savingNote} onClick={() => setNoteDraft(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : notes ? (
              <Notes text={notes} />
            ) : (
              <p className="text-sm text-muted-foreground">
                No notes saved yet. Add a two-line takeaway above so you have something concrete to check next time.
              </p>
            )}

            {card.solution && (
              <details open={!notes} className="pt-1">
                <summary className="mb-3 cursor-pointer text-sm font-semibold">Your last solution</summary>
                <CodeBlock code={card.solution} language={card.language} />
              </details>
            )}
          </section>

          <MistakeChips value={mistakes} onChange={setMistakes} />

          <section className="space-y-3 border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-semibold">How well did you know it?</p>
              {mode === "resolve" && (
                <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                  Time spent
                  <Input
                    type="number"
                    min={1}
                    max={600}
                    value={minutes}
                    onChange={(e) => setMinutes(Math.max(1, Math.min(600, Number(e.target.value) || 1)))}
                    className="h-8 w-16 px-2 text-center tabular-nums"
                  />
                  min
                </label>
              )}
            </div>
            <GradeButtons
              intervals={card.intervals}
              suggested={mode === "resolve" && minutes >= MIN_TIMED ? suggestGrade(minutes, card.difficulty, mistakes.length) : undefined}
              onGrade={(g) => void grade(g)}
              disabled={saving}
              shortcutKeys
              label="How well did you know it?"
            />
          </section>
        </div>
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
            <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${grade === 1 ? "bg-forgot-fill" : grade === 2 ? "bg-shaky-fill" : "bg-solid-fill"}`} />
            <span className="min-w-0 flex-1 truncate font-medium">{card.title}</span>
            <span className="text-sm text-muted-foreground">again in {plural(interval, "day")}</span>
          </li>
        ))}
      </ul>
      <Button size="lg" onClick={onLeave} autoFocus>Finish</Button>
    </div>
  );
}
