import { plural } from "@/lib/client";
import { formatDay } from "@/lib/core/dates";
import { MIN_REVIEWS, type AccuracyWeek } from "./stats";

export function AccuracyChart({ weeks, target }: { weeks: AccuracyWeek[]; target: number }) {
  const total = weeks.reduce((sum, w) => sum + w.total, 0);
  if (total < MIN_REVIEWS) {
    const more = MIN_REVIEWS - total;
    return (
      <p className="max-w-[60ch] text-muted-foreground">
        {plural(more, "more rated review")} needed before this means anything. It counts recalls and re-solves from the last {weeks.length} weeks.
      </p>
    );
  }
  const overall = weeks.reduce((sum, w) => sum + w.passed, 0) / total;
  const goal = Math.round(target * 100);
  const floor = Math.min(50, ...weeks.flatMap((w) => (w.rate === null ? [] : [Math.floor(w.rate * 10) * 10])));
  const x = (i: number) => `${2 + (i / (weeks.length - 1)) * 96}%`;
  const y = (percent: number) => `${4 + ((100 - percent) / (100 - floor)) * 92}%`;
  const ticks = [100, (100 + floor) / 2, floor];

  return (
    <figure className="space-y-3">
      <figcaption>
        You remembered {Math.round(overall * 100)}% of {plural(total, "review")} over the last {weeks.length} weeks. Your target is {goal}%.
      </figcaption>
      <div aria-hidden className="flex gap-2 text-xs text-muted-foreground">
        <div className="relative h-44 w-9 shrink-0">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2 tabular-nums" style={{ top: y(t) }}>{t}%</span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <svg className="block h-44 w-full overflow-visible">
            {ticks.map((t) => (
              <line key={t} x1="0" x2="100%" y1={y(t)} y2={y(t)} className="stroke-border" />
            ))}
            <line x1="0" x2="100%" y1={y(goal)} y2={y(goal)} strokeDasharray="6 4" className="stroke-muted-foreground" strokeWidth={1.5} />
            {weeks.map((w, i) => {
              const next = weeks[i + 1];
              return w.rate !== null && next && next.rate !== null ? (
                <line key={w.start} x1={x(i)} y1={y(w.rate * 100)} x2={x(i + 1)} y2={y(next.rate * 100)} className="stroke-primary" strokeWidth={2} />
              ) : null;
            })}
            {weeks.map((w, i) =>
              w.rate === null ? null : (
                <circle key={w.start} cx={x(i)} cy={y(w.rate * 100)} r={4} className="fill-brand stroke-foreground" strokeWidth={1.5}>
                  <title>{`Week of ${formatDay(w.start)}: ${Math.round(w.rate * 100)}% of ${w.total}`}</title>
                </circle>
              )
            )}
          </svg>
          <div className="mt-1 flex justify-between">
            <span>{formatDay(weeks[0].start)}</span>
            <span>{formatDay(weeks[Math.floor(weeks.length / 2)].start)}</span>
            <span>{formatDay(weeks[weeks.length - 1].start)}</span>
          </div>
        </div>
      </div>
      <p aria-hidden className="text-xs text-muted-foreground">Solid line: share remembered each week. Dashed line: target.</p>
      <table className="sr-only">
        <caption>Share of reviews remembered, by week</caption>
        <thead>
          <tr><th scope="col">Week of</th><th scope="col">Remembered</th><th scope="col">Reviews</th></tr>
        </thead>
        <tbody>
          {weeks.filter((w) => w.rate !== null).map((w) => (
            <tr key={w.start}>
              <th scope="row">{formatDay(w.start)}</th>
              <td>{Math.round(w.rate! * 100)}%</td>
              <td>{w.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
