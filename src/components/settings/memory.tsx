"use client";

import { useState } from "react";
import { changed, SaveButton, Section, useSave } from "./section";

const CHOICES = [
  { value: 0.85, label: "85%", hint: "Fewer reviews" },
  { value: 0.9, label: "90%", hint: "Balanced" },
  { value: 0.95, label: "95%", hint: "More reviews" },
];

export function MemorySection({ retention }: { retention: number }) {
  const { save, saving } = useSave();
  const [value, setValue] = useState(retention);
  // Keep a value set some other way selectable, rather than silently replacing it.
  const choices = CHOICES.some((c) => c.value === retention)
    ? CHOICES
    : [...CHOICES, { value: retention, label: `${Math.round(retention * 100)}%`, hint: "Your current setting" }].sort((a, b) => a.value - b.value);
  const changes = changed({ desiredRetention: value }, { desiredRetention: retention });

  return (
    <Section
      id="memory"
      title="Memory"
      description="How likely you should be to remember a problem when its review comes up. Changing it reschedules everything."
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save(changes, "Recall target saved");
        }}
      >
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Target recall</legend>
          <div className="divide-y rounded-lg border bg-card">
            {choices.map((c) => (
              <label key={c.value} className="flex min-h-11 cursor-pointer items-center gap-3 px-3.5 py-2">
                <input type="radio" name="retention" className="size-4 accent-brand" checked={value === c.value} onChange={() => setValue(c.value)} />
                <span className="font-semibold tabular-nums">{c.label}</span>
                <span className="text-sm text-muted-foreground">{c.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <SaveButton saving={saving} dirty={Object.keys(changes).length > 0}>Save recall target</SaveButton>
      </form>
    </Section>
  );
}
