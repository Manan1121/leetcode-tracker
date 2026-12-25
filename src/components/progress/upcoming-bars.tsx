import { plural } from "@/lib/client";
import { formatDay, type DayKey } from "@/lib/core/dates";
import { cn } from "@/lib/utils";

export function UpcomingBars({ days }: { days: { day: DayKey; count: number }[] }) {
  const peak = Math.max(1, ...days.map((d) => d.count));
  return (
    <ol className="grid grid-cols-7 gap-x-1.5 gap-y-5 sm:grid-cols-14">
      {days.map(({ day, count }, i) => (
        <li key={day} className="min-w-0 text-center">
          <span className="sr-only">
            {i === 0 ? "Today" : formatDay(day, { weekday: "long", month: "long", day: "numeric" })}: {plural(count, "review")}
          </span>
          <span aria-hidden className="block">
            <span className="flex h-24 flex-col items-stretch justify-end border-b">
              {count > 0 && <span className="text-sm tabular-nums">{count}</span>}
              <span className="block w-full rounded-t-sm bg-brand" style={{ height: `${(count / peak) * 75}%` }} />
            </span>
            <span className={cn("mt-1 block text-xs", i === 0 ? "font-semibold" : "text-muted-foreground")}>
              {i === 0 ? "Today" : formatDay(day, { weekday: "short" })}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
