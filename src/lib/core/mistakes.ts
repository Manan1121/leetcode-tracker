/** Tags for what went wrong. Stored as ids; labels can change freely. */
export const MISTAKES = [
  { id: "wrong-pattern", label: "Wrong pattern" },
  { id: "missed-edge-case", label: "Missed edge case" },
  { id: "off-by-one", label: "Off by one" },
  { id: "complexity", label: "Too slow" },
  { id: "implementation", label: "Got lost in the code" },
  { id: "misread", label: "Misread the problem" },
  { id: "needed-hint", label: "Needed a hint" },
] as const;
export const MISTAKE_IDS = MISTAKES.map((m) => m.id) as [string, ...string[]];
export const mistakeLabel = (id: string) => MISTAKES.find((m) => m.id === id)?.label ?? id;
