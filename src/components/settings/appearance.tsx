"use client";

import { useTheme } from "next-themes";
import { Section } from "./section";
import { useMounted } from "./use-mounted";

const THEMES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Match my device" },
];

export function AppearanceSection() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

  return (
    <Section id="appearance" title="Appearance" description="Applies to this browser as soon as you choose.">
      <fieldset disabled={!mounted}>
        <legend className="sr-only">Theme</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          {THEMES.map(({ value, label }) => (
            <label key={value} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium">
              <input type="radio" name="theme" className="size-4 accent-brand" checked={mounted && theme === value} onChange={() => setTheme(value)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
    </Section>
  );
}
