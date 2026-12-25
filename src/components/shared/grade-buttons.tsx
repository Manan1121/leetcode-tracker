"use client";

import { GRADES, type Grade } from "@/lib/core/memory";
import { cn } from "@/lib/utils";

const TONE: Record<Grade, string> = {
  1: "hover:border-forgot hover:bg-forgot-wash data-[on=true]:border-forgot data-[on=true]:bg-forgot-wash",
  2: "hover:border-shaky hover:bg-shaky-wash data-[on=true]:border-shaky data-[on=true]:bg-shaky-wash",
  3: "hover:border-solid hover:bg-solid-wash data-[on=true]:border-solid data-[on=true]:bg-solid-wash",
  4: "hover:border-solid hover:bg-solid-wash data-[on=true]:border-solid data-[on=true]:bg-solid-wash",
};

export const formatInterval = (days: number) => (days < 31 ? `${days}d` : days < 365 ? `${Math.round(days / 30.4)}mo` : "1y");

/**
 * The one way to rate a problem anywhere in the app.
 * Pass `value` to use it as a form field, or omit it to act on click.
 */
export function GradeButtons({
  value,
  onGrade,
  intervals,
  suggested,
  disabled,
  compact,
  shortcutKeys,
  label = "How did it go?",
}: {
  value?: Grade | null;
  onGrade: (grade: Grade) => void;
  intervals?: Record<Grade, number>;
  suggested?: Grade;
  disabled?: boolean;
  compact?: boolean;
  shortcutKeys?: boolean;
  label?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("grid grid-cols-4 gap-2", compact && "gap-1.5")}>
      {GRADES.map(({ grade, label: name, hint }) => (
        <button
          key={grade}
          type="button"
          disabled={disabled}
          data-on={value === grade}
          aria-pressed={value === undefined ? undefined : value === grade}
          title={hint}
          onClick={() => onGrade(grade)}
          className={cn(
            "relative flex min-w-0 flex-col items-center justify-center rounded-lg border border-input/60 bg-card font-semibold transition-colors disabled:opacity-50",
            compact ? (intervals ? "min-h-12 px-1.5 py-1 text-sm" : "h-9 px-2 text-sm") : "min-h-16 px-1 py-2.5",
            TONE[grade]
          )}
        >
          {shortcutKeys && (
            <kbd className="absolute left-2 top-1.5 hidden font-sans text-[11px] font-normal text-muted-foreground md:inline">
              {grade}
            </kbd>
          )}
          <span>{name}</span>
          {compact ? (
            intervals && <span className="text-[11px] font-normal text-muted-foreground">{formatInterval(intervals[grade])}</span>
          ) : (
            <span className="text-xs font-normal text-muted-foreground">
              {intervals ? `next in ${formatInterval(intervals[grade])}` : <span className="hidden sm:inline">{hint}</span>}
            </span>
          )}
          {suggested === grade && (
            <span className="absolute -top-2.5 rounded-sm bg-foreground px-1.5 text-[11px] font-medium leading-4 text-background">
              suggested
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
