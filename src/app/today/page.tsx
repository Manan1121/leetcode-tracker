import type { Metadata } from "next";
import Link from "next/link";
import { Flame } from "lucide-react";
import { FirstSteps } from "@/components/today/first-steps";
import { PlanList } from "@/components/today/plan-list";
import { RateSynced } from "@/components/today/rate-synced";
import { Runway } from "@/components/today/runway";
import { SyncOnOpen } from "@/components/today/sync-on-open";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/client";
import { formatDay } from "@/lib/core/dates";
import { EXTRA_MINUTES, parseExtra, type Phase } from "@/lib/core/plan";
import { requireUser } from "@/server/session";
import { isStale } from "@/server/sync";
import { getToday } from "@/server/today";

export const metadata: Metadata = { title: "Today" };

const PHASE_LABEL: Record<Phase, string> = {
  learn: "Learning phase",
  consolidate: "Consolidation phase",
  taper: "Final-week taper",
};

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ extra?: string }> }) {
  const user = await requireUser();
  const extra = parseExtra((await searchParams).extra);
  const budget = user.dailyMinutes + extra * EXTRA_MINUTES;
  const data = await getToday(user, extra * EXTRA_MINUTES);
  const planned = data.items.reduce((sum, item) => sum + item.minutes, 0);
  const firstRun = data.tracked === 0 && !user.leetcodeUsername;

  const totalBar = Math.max(budget, data.spentMinutes + planned, 1);
  const donePct = Math.min(100, (data.spentMinutes / totalBar) * 100);
  const planPct = Math.min(100 - donePct, (planned / totalBar) * 100);

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>{formatDay(data.today, { weekday: "long", month: "long", day: "numeric" })}</span>
          {data.interviewDate && (
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
              {PHASE_LABEL[data.phase]}
            </span>
          )}
          {data.streak > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-brand-wash px-2 py-0.5 text-xs font-semibold text-foreground">
              <Flame aria-hidden className="size-3.5 text-brand" /> {plural(data.streak, "day")} streak
            </span>
          )}
          <SyncOnOpen connected={!!user.leetcodeUsername} stale={isStale(user)} />
        </div>

        <h1>
          {data.items.length > 0
            ? `${plural(planned, "minute")} left in today's plan`
            : data.done.length > 0
              ? "Today's plan is done"
              : "Nothing to do today"}
        </h1>

        {(data.spentMinutes > 0 || planned > 0) && (
          <div className="max-w-xl space-y-1.5">
            <div className="flex justify-between text-xs tabular-nums text-muted-foreground">
              <span>{data.spentMinutes} min done today</span>
              <span>{budget} min daily target</span>
            </div>
            <div
              role="progressbar"
              aria-label="Daily study budget"
              aria-valuemin={0}
              aria-valuemax={budget}
              aria-valuenow={Math.min(budget, data.spentMinutes)}
              className="flex h-2 overflow-hidden rounded-full bg-muted"
            >
              {donePct > 0 && <span className="bg-solid-fill transition-[width] duration-300" style={{ width: `${donePct}%` }} />}
              {planPct > 0 && <span className="bg-brand/60 transition-[width] duration-300" style={{ width: `${planPct}%` }} />}
            </div>
          </div>
        )}
      </header>

      <Runway
        today={data.today}
        interviewDate={data.interviewDate}
        daysLeft={data.daysLeft}
        upcoming={data.upcoming}
        dueToday={data.items.filter((i) => i.kind !== "new").length + data.deferred}
      />

      {firstRun && <FirstSteps hasDate={!!user.interviewDate} dailyMinutes={user.dailyMinutes} />}
      {data.toRate.length > 0 && <RateSynced solves={data.toRate} today={data.today} />}

      {data.items.length > 0 ? (
        <PlanList items={data.items} deferred={data.deferred} extra={extra} />
      ) : (
        <section className="space-y-4">
          <p className="max-w-[60ch]">
            {data.phase === "taper"
              ? "No new topics this close to the interview. Rest is useful now, or run a mock to stay sharp."
              : "You've used today's time. Stopping here is fine: the plan already accounts for it."}
          </p>
          <div className="flex flex-wrap gap-2">
            {data.phase !== "taper" && (
              <Button asChild variant="outline">
                <Link href={`/today?extra=${extra + 1}`} scroll={false}>Add {EXTRA_MINUTES} minutes</Link>
              </Button>
            )}
            <Button asChild variant="outline"><Link href="/mock">Run a mock interview</Link></Button>
          </div>
        </section>
      )}

      {data.done.length > 0 && (
        <section>
          <h2 className="mb-3">Done today</h2>
          <ul className="space-y-1.5">
            {data.done.map((d) => (
              <li key={d.id} className="flex items-baseline gap-2">
                <span aria-hidden className={`size-2 shrink-0 translate-y-[-1px] rounded-full ${d.grade === 1 ? "bg-forgot-fill" : d.grade === 2 ? "bg-shaky-fill" : "bg-solid-fill"}`} />
                <Link href={`/library/${d.slug}`} className="hover:underline">{d.title}</Link>
                <span className="text-sm text-muted-foreground">{{ solve: "solved", resolve: "re-solved", recall: "recalled", mock: "in a mock" }[d.kind]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
