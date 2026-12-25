import type { Metadata } from "next";
import Link from "next/link";
import { AccuracyChart } from "@/components/progress/accuracy-chart";
import { Heatmap } from "@/components/progress/heatmap";
import { MistakeBars } from "@/components/progress/mistake-bars";
import { MockHistory } from "@/components/progress/mock-history";
import { PatternSummary } from "@/components/progress/pattern-summary";
import { UpcomingBars } from "@/components/progress/upcoming-bars";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/core/dates";
import { SOLID_COUNT } from "@/lib/core/patterns";
import { getProgress } from "@/server/progress";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Progress" };

export default async function ProgressPage() {
  const user = await requireUser();
  const data = await getProgress(user);

  if (data.tracked === 0) {
    return (
      <div className="space-y-4">
        <h1>No progress to show yet</h1>
        <p className="max-w-[60ch] text-muted-foreground">Solve your first problem and this page will track what you&apos;re likely to remember.</p>
        <Button asChild><Link href="/today">Go to today&apos;s plan</Link></Button>
      </div>
    );
  }

  const solid = data.patterns.filter((p) => p.status === "solid").length;
  const when = data.interviewDate ? formatDay(data.interviewDate) : null;

  return (
    <div className="space-y-12">
      <section className="space-y-4">
        <header className="space-y-2">
          <h1>
            {solid} of {data.patterns.length} patterns {solid === 1 ? "is" : "are"} solid {when ? `for ${when}` : "today"}
          </h1>
          <p className="max-w-[65ch] text-muted-foreground">
            Solid means at least {SOLID_COUNT} problems in the pattern that you&apos;re 80% likely to remember {when ? `on ${when}` : "today"}, each one holding for a week or more.
          </p>
        </header>
        <PatternSummary patterns={data.patterns} />
      </section>

      <section className="space-y-4">
        <h2>Reviews coming up</h2>
        <UpcomingBars days={data.upcoming} />
      </section>

      <section className="space-y-3">
        <h2>Activity</h2>
        <p>{data.streak > 0 ? `You've practiced ${data.streak === 1 ? "1 day" : `${data.streak} days in a row`}.` : "No streak running right now."}</p>
        <Heatmap weeks={data.weeks} />
      </section>

      <div className="grid gap-x-10 gap-y-12 lg:grid-cols-2">
        <section className="min-w-0 space-y-3">
          <h2>Recall accuracy</h2>
          <AccuracyChart weeks={data.accuracy} target={data.retention} />
        </section>

        <section className="min-w-0 space-y-3">
          <h2>Mistakes in the last 60 days</h2>
          <MistakeBars mistakes={data.mistakes} />
        </section>

      </div>

      <section className="space-y-3">
        <h2>Past mock interviews</h2>
        <MockHistory mocks={data.mocks} />
      </section>
    </div>
  );
}
