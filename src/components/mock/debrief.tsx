"use client";

import { GradeButtons } from "@/components/shared/grade-buttons";
import { MistakeChips } from "@/components/shared/mistake-chips";
import { Difficulty } from "@/components/shared/difficulty";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmDiscard } from "./confirm";
import { isComplete, shouldLog, type MockState, type Outcome, type SessionProblem } from "./session";

const OUTCOMES: { id: Outcome; label: string }[] = [
  { id: "solved", label: "Solved" },
  { id: "partial", label: "Partly" },
  { id: "unsolved", label: "Not solved" },
];

export function Debrief({
  state,
  saving,
  onChange,
  onSave,
  onDiscard,
}: {
  state: MockState;
  saving: boolean;
  onChange: (problem: number, patch: Partial<SessionProblem>) => void;
  onSave: () => void;
  onDiscard: () => void;
}) {
  const ready = state.problems.every(isComplete);
  const someSaved = state.problems.some((p) => p.saved);

  return (
    <form
      className="space-y-10"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSave();
      }}
    >
      <header className="space-y-2">
        <h1>How did it go?</h1>
        <p className="text-muted-foreground">Be honest. This decides when you&apos;ll see each problem again.</p>
      </header>

      {state.problems.map((p, i) => (
        <section key={p.slug} className="max-w-xl space-y-5">
          <div className="space-y-1">
            <h2>{p.title}</h2>
            <p>Pattern: <strong>{p.pattern}</strong></p>
            <Difficulty level={p.difficulty} />
          </div>
          {p.saved && <p role="status">Already saved to your library.</p>}
          {/* A saved problem is locked: changes here could no longer reach the library. */}
          <fieldset disabled={p.saved || saving} className="space-y-5 disabled:opacity-60">
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Outcome</legend>
              <div className="grid grid-cols-3 gap-2">
                {OUTCOMES.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={p.outcome === o.id}
                    onClick={() => onChange(i, { outcome: o.id, ...(o.id === "unsolved" && p.grade === null ? { grade: 1 } : {}) })}
                    className="min-h-10 rounded-lg border border-input/60 bg-card px-2 text-sm font-semibold hover:border-input aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="space-y-2">
              <Label htmlFor={`minutes-${p.slug}`}>Minutes used</Label>
              <Input id={`minutes-${p.slug}`} type="number" inputMode="numeric" required min={0} max={600} step={1} value={p.minutes} onChange={(e) => onChange(i, { minutes: e.target.value })} className="w-28" />
            </div>
            {p.outcome !== null &&
              (shouldLog(p) ? (
                <>
                  <GradeButtons value={p.grade} onGrade={(grade) => onChange(i, { grade })} label={`How did ${p.title} go?`} />
                  <MistakeChips value={p.mistakes} onChange={(mistakes) => onChange(i, { mistakes })} />
                </>
              ) : (
                <p className="text-sm text-muted-foreground">This stays out of your library because you haven&apos;t solved it yet. It still counts in your mock history.</p>
              ))}
          </fieldset>
        </section>
      ))}

      <div className="space-y-2">
        {!ready && <p className="text-sm text-muted-foreground">Choose an outcome, minutes and a rating for each problem to save.</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!ready || saving}>{saving ? "Saving" : "Save interview"}</Button>
          <ConfirmDiscard
            trigger="Discard"
            title="Discard this interview?"
            description={someSaved ? "Problems already saved stay in your library, but the interview won't appear in your history." : "Nothing from it will be saved."}
            disabled={saving}
            onConfirm={onDiscard}
          />
        </div>
      </div>
    </form>
  );
}
