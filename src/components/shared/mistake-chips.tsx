"use client";

import { MISTAKES } from "@/lib/core/mistakes";

export function MistakeChips({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">
        What tripped you up? <span className="font-normal text-muted-foreground">Optional</span>
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {MISTAKES.map(({ id, label }) => {
          const on = value.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((v) => v !== id) : [...value, id])}
              className="rounded-md border border-input/60 px-2.5 py-1.5 text-sm transition-colors hover:border-input aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
            >
              {label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
