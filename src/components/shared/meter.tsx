import { cn } from "@/lib/utils";

/** How much of something is done. Always shows the numbers as text too. */
export function Meter({ value, max, label, className }: { value: number; max: number; label: string; className?: string }) {
  return (
    <span className={cn("flex items-center gap-3 text-sm text-muted-foreground", className)}>
      <span aria-hidden className="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-border">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
      </span>
      <span className="tabular-nums">{label}</span>
    </span>
  );
}
