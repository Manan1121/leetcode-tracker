import { plural } from "@/lib/client";
import { formatDay } from "@/lib/core/dates";
import { cn } from "@/lib/utils";
import { heatLevel, type HeatDay } from "./stats";

const SHADE = ["bg-muted", "bg-brand/30", "bg-brand/50", "bg-brand/75", "bg-brand"];
const LEGEND = ["0", "1", "2", "3–4", "5+"];
/** Weeks that fit on a narrow phone; all of them show from the sm breakpoint. */
const PHONE_WEEKS = 15;
const CELL = "size-3.5 rounded-[3px] sm:size-4";

export function Heatmap({ weeks }: { weeks: (HeatDay | null)[][] }) {
  const all = weeks.flat().filter((d): d is HeatDay => d !== null);
  const total = all.reduce((sum, d) => sum + d.count, 0);
  const active = all.filter((d) => d.count > 0).length;
  const month = (i: number) => formatDay(weeks[i][0]!.day, { month: "short" });
  // Label the column where a month begins; skip a first label that would collide with the next.
  const label = (i: number) => (i === 0 ? (month(0) === month(2) ? month(0) : "") : month(i) !== month(i - 1) ? month(i) : "");

  return (
    <figure className="space-y-3">
      <figcaption className="text-sm text-muted-foreground">
        {plural(total, "problem session")} on {plural(active, "day")} in the last {weeks.length} weeks.
        <span className="sm:hidden"> The chart shows the last {PHONE_WEEKS}.</span>
      </figcaption>
      <div aria-hidden className="flex gap-[3px] overflow-hidden pr-3">
        <div className="mr-1 flex flex-col gap-[3px] pt-5 text-xs text-muted-foreground">
          {["", "Mon", "", "Wed", "", "Fri", ""].map((name, i) => (
            <span key={i} className="h-3.5 leading-[14px] sm:h-4 sm:leading-4">{name}</span>
          ))}
        </div>
        {weeks.map((week, i) => (
          <div key={week[0]!.day} className={cn("flex-col gap-[3px]", i < weeks.length - PHONE_WEEKS ? "hidden sm:flex" : "flex")}>
            <span className="h-[17px] w-3.5 whitespace-nowrap text-xs leading-none text-muted-foreground sm:w-4">{label(i)}</span>
            {week.map((d, j) =>
              d ? (
                <span key={d.day} className={cn(CELL, SHADE[heatLevel(d.count)])} title={`${formatDay(d.day, { weekday: "short", month: "short", day: "numeric" })}: ${d.count}`} />
              ) : (
                <span key={j} className={CELL} />
              )
            )}
          </div>
        ))}
      </div>
      <div aria-hidden className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>Problems in a day</span>
        {SHADE.map((shade, i) => (
          <span key={shade} className="inline-flex items-center gap-1">
            <span className={cn("size-3 rounded-[3px]", shade)} />
            {LEGEND[i]}
          </span>
        ))}
      </div>
    </figure>
  );
}
