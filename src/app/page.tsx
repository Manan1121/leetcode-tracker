import Link from "next/link";
import { redirect } from "next/navigation";
import { ForgettingCurve } from "@/components/landing/forgetting-curve";
import { Button } from "@/components/ui/button";
import { currentUser } from "@/server/session";

const STEPS = [
  {
    title: "Solve on LeetCode",
    body: "Practice where you already do. Add your username and nothing else: only your public profile is read.",
  },
  {
    title: "It appears here",
    body: "Accepted solves are imported and scheduled. The browser extension also asks how each one went, right on the LeetCode page.",
  },
  {
    title: "Get today's plan",
    body: "A list that fits the minutes you have: quick recalls, full re-solves and new problems from your thinnest patterns.",
  },
  {
    title: "Be ready on the date",
    body: "New patterns come early, reviews take over, and the last week adds nothing new.",
  },
];

export default async function Home() {
  if (await currentUser()) redirect("/today");

  return (
    <div className="space-y-20">
      <section className="space-y-8">
        <div className="panel relative space-y-4 overflow-hidden px-6 py-10 sm:px-10 sm:py-14">
          <span aria-hidden className="pointer-events-none absolute -top-16 -right-12 size-56 rounded-full bg-[#ffa116]/25 blur-3xl" />
          <span aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 size-56 rounded-full bg-[#00b8a3]/20 blur-3xl" />
          <h1 className="relative max-w-[18ch] sm:text-5xl">Be ready on interview day, not only the day you solved it</h1>
          <p className="relative max-w-[60ch] text-lg text-muted-foreground">
            A problem you solved three weeks ago may be gone by the time someone asks it. This tracker estimates what you are about to forget and puts it in front of you in time.
          </p>
          <div className="relative flex flex-wrap gap-2 pt-2">
            <Button asChild size="lg"><Link href="/register">Create account</Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/login">Sign in</Link></Button>
          </div>
        </div>
        <ForgettingCurve />
      </section>

      <section aria-labelledby="how" className="space-y-6">
        <h2 id="how">How it works</h2>
        <ol className="grid gap-x-12 gap-y-8 sm:grid-cols-2">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#111111] font-bold text-[#ffa116] ring-1 ring-border">{i + 1}</span>
              <div className="space-y-1">
                <h3 className="text-lg font-bold">{step.title}</h3>
                <p className="max-w-[45ch] text-muted-foreground">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
