import { mistakeLabel } from "@/lib/core/mistakes";

export function MistakeBars({ mistakes }: { mistakes: { id: string; count: number }[] }) {
  if (mistakes.length === 0) {
    return <p className="max-w-[60ch] text-muted-foreground">No mistakes tagged in the last 60 days. Tag what tripped you up when you rate a problem and patterns will show here.</p>;
  }
  const peak = mistakes[0].count;
  return (
    <ul className="max-w-xl space-y-3">
      {mistakes.map(({ id, count }) => (
        <li key={id}>
          <div className="flex justify-between gap-3 text-sm">
            <span>{mistakeLabel(id)}</span>
            <span className="tabular-nums">{count}</span>
          </div>
          <div aria-hidden className="mt-1 h-2 rounded-full bg-muted">
            <div className="h-full rounded-full bg-brand" style={{ width: `${(count / peak) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
