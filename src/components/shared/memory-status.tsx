import { cn } from "@/lib/utils";

export type MemoryStatus = "solid" | "shaky" | "untouched";

const STYLE: Record<MemoryStatus, { label: string; chip: string; dot: string }> = {
  solid: { label: "Solid", chip: "bg-solid-wash text-solid", dot: "bg-solid-fill" },
  shaky: { label: "Shaky", chip: "bg-shaky-wash text-shaky", dot: "bg-shaky-fill" },
  untouched: { label: "Not started", chip: "bg-muted text-muted-foreground", dot: "border border-input" },
};

export const STATUS_FILL: Record<MemoryStatus, string> = {
  solid: "border border-solid bg-solid-fill",
  shaky: "border border-shaky bg-shaky-wash",
  untouched: "border border-input bg-card",
};

export const statusLabel = (status: MemoryStatus) => STYLE[status].label;

export function StatusChip({ status, className }: { status: MemoryStatus; className?: string }) {
  const s = STYLE[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-sm font-medium", s.chip, className)}>
      <span aria-hidden className={cn("size-2 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

/** How close a pattern is to the 3 secure problems needed for Solid. */
export function SolidPips({ secure, target = 3, className }: { secure: number; target?: number; className?: string }) {
  const filled = Math.min(target, secure);
  return (
    <span
      className={cn("inline-flex items-center gap-1", className)}
      role="img"
      aria-label={`${Math.min(secure, target)} of ${target} secure problems for solid`}
      title={`${secure} secure (${target} needed for solid)`}
    >
      {Array.from({ length: target }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={cn("size-2 rounded-full", i < filled ? "bg-solid-fill" : "border border-input bg-muted")}
        />
      ))}
    </span>
  );
}

/** How likely a problem is to be remembered right now. `recall` is 0-1. */
export function RecallBar({ recall, className }: { recall: number; className?: string }) {
  const percent = Math.round(recall * 100);
  const tone = recall >= 0.9 ? "bg-solid-fill" : recall >= 0.7 ? "bg-shaky-fill" : "bg-forgot-fill";
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm tabular-nums", className)} title={`${percent}% likely to remember today`}>
      <span aria-hidden className="h-1.5 w-14 overflow-hidden rounded-full bg-muted">
        <span className={cn("block h-full rounded-full", tone)} style={{ width: `${percent}%` }} />
      </span>
      {percent}%
    </span>
  );
}
