import { cn } from "@/lib/utils";

const NAMES: Record<number, string> = { 1: "Easy", 2: "Medium", 3: "Hard" };

/** One to three filled bars. Ink, not colour: colour is reserved for memory. */
export function Difficulty({ level, className }: { level: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm text-muted-foreground", className)}>
      <span aria-hidden className="flex items-end gap-0.5">
        {[1, 2, 3].map((n) => (
          <span key={n} className={cn("w-1 rounded-[1px]", n <= level ? "bg-foreground/75" : "bg-foreground/20")} style={{ height: 4 + n * 3 }} />
        ))}
      </span>
      {NAMES[level]}
    </span>
  );
}
