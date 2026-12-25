import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { FirstSteps } from "@/components/today/first-steps";
import { PlanList } from "@/components/today/plan-list";
import { RateSynced } from "@/components/today/rate-synced";
import { SyncOnOpen } from "@/components/today/sync-on-open";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/client";
import { formatDay } from "@/lib/core/dates";
import { EXTRA_MINUTES, parseExtra } from "@/lib/core/plan";
import { requireUser } from "@/server/session";
import { isStale } from "@/server/sync";
import { getToday } from "@/server/today";

export const metadata: Metadata = { title: "Today" };

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ extra?: string }> }) {
  const user = await requireUser();
  const extra = parseExtra((await searchParams).extra);
  const budget = user.dailyMinutes + extra * EXTRA_MINUTES;
  const data = await getToday(user, extra * EXTRA_MINUTES);
  const planned = data.items.reduce((sum, item) => sum + item.minutes, 0);
  const firstRun = data.tracked === 0 && !user.leetcodeUsername;
  const donePct = Math.min(100, Math.round((data.spentMinutes / Math.max(budget, 1)) * 100));

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1>Today</h1>
          <SyncOnOpen connected={!!user.leetcodeUsername} stale={isStale(user)} />
        </div>

        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
          <span>{formatDay(data.today, { weekday: "short", month: "short", day: "numeric" })}</span>
          {data.daysLeft !== null && (
            <>
              <span>·</span>
              <Link href="/settings" className="text-foreground hover:underline">
                {data.daysLeft === 0 ? "Interview today" : `${plural(data.daysLeft, "day")} to interview`}
              </Link>
            </>
          )}
          {data.streak > 1 && (
            <>
              <span>·</span>
              <span>{data.streak}-day streak</span>
            </>
          )}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-sm">
          <div className="min-w-0">
            <p className="break-words font-semibold">
              {data.focusList ? `Preparing for: ${data.focusList.name}` : "General practice"}
            </p>
            <p className="text-muted-foreground">
              {data.focusList ? "Company-only · New questions and reviews stay in this list." : "New questions and reviews from across your library and catalog."}
            </p>
          </div>
          <Link href="/library?view=lists" className="link shrink-0">
            {data.focusList ? "Change list" : "Choose a company list"}
          </Link>
        </div>

        {(data.spentMinutes > 0 || planned > 0) && (
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-xs tabular-nums text-muted-foreground">
              <span>
                {data.items.length > 0
                  ? `${plural(data.items.length, "problem")} left (~${planned} min)`
                  : "Daily target complete"}
              </span>
              <span>
                {data.spentMinutes} / {budget} min done
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Daily study progress"
              aria-valuemin={0}
              aria-valuemax={budget}
              aria-valuenow={Math.min(budget, data.spentMinutes)}
              className="h-1.5 overflow-hidden rounded-full bg-muted"
            >
              <div className="h-full rounded-full bg-solid-fill transition-[width] duration-300" style={{ width: `${donePct}%` }} />
            </div>
          </div>
        )}
      </header>

      {firstRun && <FirstSteps hasDate={!!user.interviewDate} dailyMinutes={user.dailyMinutes} />}

      {data.items.length > 0 ? (
        <PlanList items={data.items} deferred={data.deferred} extra={extra} />
      ) : (
        <section className="panel space-y-3 p-5 sm:p-6">
          <h2 className="text-lg">
            {data.focusList?.total === 0 ? "This list is empty" : data.focusList?.remaining === 0 && data.deferred === 0 ? "All list problems solved" : data.done.length > 0 ? "You're done for today" : "Nothing due right now"}
          </h2>
          <p className="max-w-[58ch] text-sm text-muted-foreground">
            {data.focusList?.total === 0
              ? "Add problems to this list or choose another company list to build your plan."
              : data.focusList?.remaining === 0 && data.deferred === 0
              ? "Reviews will appear here when scheduled. Choose another list if you want new questions."
              : data.phase === "taper"
              ? "No new topics in the final week before your interview. Rest up, or run a short mock to stay sharp."
              : data.focusList
              ? "No more questions from this list fit today's plan. Add time or manage your list; premium-only questions are excluded."
              : "You've covered today's planned work. Add extra time if you want to keep going."}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {data.phase !== "taper" && (!data.focusList || data.focusList.remaining > 0 || data.deferred > 0) && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/today?extra=${extra + 1}`} scroll={false}>Add {EXTRA_MINUTES} min</Link>
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <Link href="/mock">Mock interview</Link>
            </Button>
            {data.deferred > 0 && (
              <Button asChild variant="ghost" size="sm">
                <Link href="/review?all=1">Review {plural(data.deferred, "deferred problem")}</Link>
              </Button>
            )}
          </div>
        </section>
      )}

      {data.toRate.length > 0 && <RateSynced solves={data.toRate} today={data.today} />}

      {data.done.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-base text-muted-foreground">Completed today ({data.done.length})</h2>
          <ul className="space-y-1.5 text-sm">
            {data.done.map((d) => (
              <li key={d.id} className="flex items-center gap-2">
                <Check aria-hidden className={`size-4 shrink-0 ${d.grade === 1 ? "text-forgot" : d.grade === 2 ? "text-shaky" : "text-solid"}`} />
                <Link href={`/library/${d.slug}`} className="font-medium hover:underline">{d.title}</Link>
                <span className="text-muted-foreground">· {{ solve: "solved", resolve: "re-solved", recall: "recalled", mock: "mock" }[d.kind]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
