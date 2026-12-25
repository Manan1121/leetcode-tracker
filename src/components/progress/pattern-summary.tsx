import Link from "next/link";
import { StatusChip, STATUS_FILL, statusLabel, type MemoryStatus } from "@/components/shared/memory-status";
import type { PatternReadiness } from "@/lib/core/patterns";
import { cn } from "@/lib/utils";

const ORDER: MemoryStatus[] = ["solid", "shaky", "untouched"];

/** One block per pattern, strongest first. */
export function PatternSummary({ patterns }: { patterns: PatternReadiness[] }) {
  const sorted = ORDER.flatMap((status) => patterns.filter((p) => p.status === status));
  const weakest = patterns.filter((p) => p.status === "shaky").sort((a, b) => a.strength - b.strength).slice(0, 3);
  return (
    <div className="space-y-4">
      <ul className="flex gap-1">
        {sorted.map((p) => (
          <li key={p.id} className="flex-1">
            <Link href={`/patterns/${p.id}`} title={`${p.name}: ${statusLabel(p.status)}`} className={cn("block h-10 rounded-[4px] hover:opacity-75", STATUS_FILL[p.status])}>
              <span className="sr-only">{p.name}, {statusLabel(p.status)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <ul className="flex flex-wrap gap-x-5 gap-y-2">
        {ORDER.map((status) => (
          <li key={status} className="flex items-center gap-2 text-sm">
            <StatusChip status={status} /> <span className="tabular-nums">{patterns.filter((p) => p.status === status).length}</span>
          </li>
        ))}
      </ul>
      <p>
        {weakest.length > 0 && (
          <>
            Weakest right now:{" "}
            {weakest.map((p, i) => (
              <span key={p.id}>
                {i > 0 && (i === weakest.length - 1 ? " and " : ", ")}
                <Link href={`/patterns/${p.id}`} className="link">{p.name}</Link>
              </span>
            ))}
            .{" "}
          </>
        )}
        <Link href="/patterns" className="link">See every pattern</Link>
      </p>
    </div>
  );
}
