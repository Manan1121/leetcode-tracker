"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, formatDay, type DayKey } from "@/lib/core/dates";
import type { Curve } from "@/server/library";

const HEIGHT = 240;
const LEFT = 44;
const RIGHT = 10;
const TOP = 26;
const BOTTOM = 30;

const percent = (v: number) => `${Math.round(v * 100)}%`;

/** Drawn at its real pixel width, so labels stay readable on a phone. */
export function ForgettingCurve({ curve, recall, dueDay, reviews }: { curve: Curve; recall: number; dueDay: DayKey; reviews: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(box.current!);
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

  return (
    <figure className="panel space-y-3 p-3 sm:p-4">
      <div ref={box} style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg width={width} height={HEIGHT} aria-hidden className="block text-sm">
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} className="stroke-border" />
                <text x={LEFT - 8} y={y(tick) + 5} textAnchor="end" className="fill-muted-foreground tabular-nums">{percent(tick)}</text>
              </g>
            ))}
            <line x1={LEFT} x2={width - RIGHT} y1={y(curve.target)} y2={y(curve.target)} className="stroke-input" strokeWidth={1.5} />
            <line x1={todayX} x2={todayX} y1={TOP - 6} y2={HEIGHT - BOTTOM} className="stroke-foreground" />
            <text
              x={todayX}
              y={TOP - 12}
              textAnchor={todayX < LEFT + 24 ? "start" : todayX > width - RIGHT - 24 ? "end" : "middle"}
              className="fill-foreground font-medium"
            >
              Today
            </text>
            {past.map((s, i) => (
              <path key={i} d={path(s)} fill="none" className="stroke-foreground" strokeWidth={2} strokeLinejoin="round" />
            ))}
            {future.map((s, i) => (
              <path key={i} d={path(s)} fill="none" className="stroke-foreground" strokeWidth={2} strokeDasharray="5 4" />
            ))}
            {/* Each review brings recall back to 100% */}
            {curve.segments.map((s, i) => (
              <g key={i}>
                {i > 0 && <line x1={x(s[0][0])} x2={x(s[0][0])} y1={y(curve.segments[i - 1].at(-1)![1])} y2={y(1)} className="stroke-foreground" strokeOpacity={0.35} />}
                <circle cx={x(s[0][0])} cy={y(1)} r={4} className="fill-foreground" />
              </g>
            ))}
            <text x={LEFT} y={HEIGHT - 8} className="fill-muted-foreground">{date(curve.start)}</text>
            <text x={width - RIGHT} y={HEIGHT - 8} textAnchor="end" className="fill-muted-foreground">{date(curve.end)}</text>
          </svg>
        )}
      </div>
      <figcaption className="text-sm text-muted-foreground">
        Chance you remember it, by date. Dots are reviews, the straight line is your {percent(curve.target)} target, and the dashed curve is the forecast if you don&apos;t review.
      </figcaption>
      <p className="sr-only">
        First logged {formatDay(curve.start, year)}, with {reviews} {reviews === 1 ? "entry" : "entries"} in its history. The chance you remember it today is {percent(recall)}, against a target of {percent(curve.target)}. The next review is due {formatDay(dueDay, year)}. Without a review, the chance falls to {percent(curve.segments.at(-1)!.at(-1)![1])} by {formatDay(addDays(curve.start, curve.length), year)}.
      </p>
    </figure>
  );
}
