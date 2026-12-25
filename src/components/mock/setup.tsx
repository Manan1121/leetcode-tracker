"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { pickMock, SHAPES, type MockProblem, type Pool, type ShapeId } from "./pick";

const POOLS: { id: Pool; label: string }[] = [
  { id: "new", label: "New problems" },
  { id: "solved", label: "Problems I've solved" },
];

function Choices<T extends string>({ legend, name, options, value, onChange }: { legend: string; name: string; options: readonly { id: T; label: string }[]; value: T; onChange: (id: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{legend}</legend>
      <div className="panel divide-y">
        {options.map((o) => (
          <label key={o.id} className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2">
            <input type="radio" name={name} checked={value === o.id} onChange={() => onChange(o.id)} className="size-4 accent-brand" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Setup({ problems, history, onStart }: { problems: MockProblem[]; history: React.ReactNode; onStart: (picks: MockProblem[], minutes: number) => void }) {
  const [shape, setShape] = useState<ShapeId>("medium");
  const [pool, setPool] = useState<Pool>("new");
  const possible = pickMock(problems, shape, pool, () => 0) !== null;

  const form = (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        const picks = pickMock(problems, shape, pool);
        if (picks) onStart(picks, SHAPES.find((s) => s.id === shape)!.minutes);
      }}
    >
      <Choices legend="Length and shape" name="shape" options={SHAPES} value={shape} onChange={setShape} />
      <Choices legend="Where problems come from" name="pool" options={POOLS} value={pool} onChange={setPool} />
      {!possible && (
        <p role="status" className="max-w-[60ch]">
          {pool === "solved" ? "You haven't solved enough problems of this difficulty yet. Choose new problems or another shape." : "There are no new problems left for this shape. Choose problems you've solved."}
        </p>
      )}
      <Button type="submit" size="lg" disabled={!possible}>Start the clock</Button>
    </form>
  );

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1>Mock interview</h1>
        <p className="max-w-[60ch] text-muted-foreground">Timed, with the pattern hidden. Talk out loud as if someone is listening, and code on LeetCode.</p>
      </header>
      <div className="grid gap-10 lg:grid-cols-2">
        {form}
        {history && (
          <section className="min-w-0 space-y-3">
            <h2>Past mock interviews</h2>
            {history}
          </section>
        )}
      </div>
    </div>
  );
}
