"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, formatDay, type DayKey } from "@/lib/core/dates";
import type { Curve } from "@/server/library";

const HEIGHT = 240;
const DEFAULT_WIDTH = 640;
const LEFT = 44;
const RIGHT = 12;
const TOP = 28;
const BOTTOM = 30;

const percent = (v: number) => `${Math.round(v * 100)}%`;

/** Rendered immediately with viewBox so there is no blank flash, then sized to its real pixel width. */
export function ForgettingCurve({ curve, recall, dueDay, reviews }: { curve: Curve; recall: number; dueDay: DayKey; reviews: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [activeSegment, setActiveSegment] = useState<number | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const initial = Math.floor(box.current.getBoundingClientRect().width);
    if (initial > 0) setWidth(initial);
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.floor(entry.contentRect.width);
      if (next > 0) setWidth(next);
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const lowest = Math.min(curve.target, ...curve.segments.flatMap((s) => s.map(([, r]) => r)));
  const floor = Math.max(0, Math.floor(lowest * 10 - 0.5) / 10);
  const x = (day: number) => LEFT + (day / curve.length) * (width - LEFT - RIGHT);
  const y = (r: number) => TOP + ((1 - r) / (1 - floor)) * (HEIGHT - TOP - BOTTOM);
  const path = (points: [number, number][]) => points.map(([d, r], i) => `${i ? "L" : "M"}${x(d).toFixed(1)} ${y(r).toFixed(1)}`).join(" ");

  const past = curve.segments.map((s) => s.filter(([d]) => d <= curve.today)).filter((s) => s.length > 1);
  const future = curve.segments.map((s) => s.filter(([d]) => d >= curve.today)).filter((s) => s.length > 1);
  const ticks = [1, (1 + floor) / 2, floor];
  const todayX = x(curve.today);
  const year: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" };
  const longRange = curve.start.slice(0, 4) !== curve.end.slice(0, 4);
  const date = (key: DayKey) => formatDay(key, longRange ? year : undefined);

  const activePoint =
    activeSegment !== null && curve.segments[activeSegment]
      ? {
          index: activeSegment,
          day: addDays(curve.start, curve.segments[activeSegment][0][0]),
          beforeRecall: activeSegment > 0 ? curve.segments[activeSegment - 1].at(-1)?.[1] ?? null : null,
        }
      : null;

  return (
    <figure className="panel space-y-3 p-3 sm:p-4" onPointerLeave={() => setActiveSegment(null)}>
      <div ref={box} style={{ height: HEIGHT }}>
        <svg viewBox={`0 0 ${width} ${HEIGHT}`} width="100%" height={HEIGHT} aria-hidden className="block text-sm">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} className="stroke-border" />
              <text x={LEFT - 8} y={y(tick) + 5} textAnchor="end" className="fill-muted-foreground tabular-nums">{percent(tick)}</text>
            </g>
          ))}
          <line x1={LEFT} x2={width - RIGHT} y1={y(curve.target)} y2={y(curve.target)} className="stroke-input" strokeDasharray="3 3" strokeWidth={1.5} />
          <line x1={todayX} x2={todayX} y1={TOP - 6} y2={HEIGHT - BOTTOM} className="stroke-brand" strokeWidth={1.5} />
          <text
            x={todayX}
            y={TOP - 12}
            textAnchor={todayX < LEFT + 24 ? "start" : todayX > width - RIGHT - 24 ? "end" : "middle"}
            className="fill-foreground font-semibold"
          >
            Today ({percent(recall)})
          </text>
          {past.map((s, i) => (
            <path key={i} d={path(s)} fill="none" className="stroke-foreground" strokeWidth={2} strokeLinejoin="round" />
          ))}
          {future.map((s, i) => (
            <path key={i} d={path(s)} fill="none" className="stroke-foreground" strokeWidth={2} strokeDasharray="5 4" />
          ))}
          {/* Each review brings recall back to 100% */}
          {curve.segments.map((s, i) => {
            const cx = x(s[0][0]);
            const cy = y(1);
            const selected = activeSegment === i;
            return (
              <g key={i}>
                {i > 0 && (
                  <line
                    x1={cx}
                    x2={cx}
                    y1={y(curve.segments[i - 1].at(-1)![1])}
                    y2={cy}
                    className="stroke-solid-fill"
                    strokeOpacity={0.5}
                    strokeWidth={1.5}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={selected ? 6 : 4.5}
                  className={selected ? "fill-brand stroke-background" : "fill-foreground"}
                  strokeWidth={selected ? 2 : 0}
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={14}
                  fill="transparent"
                  className="cursor-pointer"
                  onPointerEnter={() => setActiveSegment(i)}
                />
              </g>
            );
          })}
          <text x={LEFT} y={HEIGHT - 8} className="fill-muted-foreground">{date(curve.start)}</text>
          <text x={width - RIGHT} y={HEIGHT - 8} textAnchor="end" className="fill-muted-foreground">{date(curve.end)}</text>
        </svg>
      </div>
      <figcaption className="text-sm text-muted-foreground">
        {activePoint ? (
          <span className="text-foreground">
            <span className="font-semibold">
              {activePoint.index === 0 ? "First solved" : `Review #${activePoint.index}`} on {formatDay(activePoint.day, year)}
            </span>
            {activePoint.beforeRecall !== null && ` — recalled from ${percent(activePoint.beforeRecall)} back to 100%`}.
          </span>
        ) : (
          <>
            Chance you remember it, by date. Dots mark solves/reviews (hover a dot to inspect), the dotted line is your {percent(curve.target)} target, and the dashed curve is the forecast without review.
          </>
        )}
      </figcaption>
      <p className="sr-only">
        First logged {formatDay(curve.start, year)}, with {reviews} {reviews === 1 ? "entry" : "entries"} in its history. The chance you remember it today is {percent(recall)}, against a target of {percent(curve.target)}. The next review is due {formatDay(dueDay, year)}. Without a review, the chance falls to {percent(curve.segments.at(-1)!.at(-1)![1])} by {formatDay(addDays(curve.start, curve.length), year)}.
      </p>
    </figure>
  );
}
