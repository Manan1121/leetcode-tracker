"use client";

import { useEffect, useState } from "react";
import { Clock } from "@/components/shared/clock";
import { Difficulty } from "@/components/shared/difficulty";
import { Button } from "@/components/ui/button";
import { leetcodeUrl } from "@/lib/client";
import { cn } from "@/lib/utils";
import { ConfirmDiscard } from "./confirm";
import { CHECKLIST, type MockState } from "./session";

/** Read from the clock each tick, so a throttled background tab stays accurate. */
function useSecondsLeft(endsAt: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

export function Running({ state, onCheck, onFinish, onAbandon }: { state: MockState; onCheck: (problem: number, item: number) => void; onFinish: () => void; onAbandon: () => void }) {
  const left = useSecondsLeft(state.endsAt);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="sr-only">Mock interview in progress</h1>
        <p role="timer" aria-label="Time left" className={cn("text-6xl font-bold tracking-tight sm:text-7xl", left === 0 && "text-muted-foreground")}>
          <Clock seconds={left} />
        </p>
        <p role="status" className="font-semibold">{left === 0 ? "Time is up. Wrap up your thought, then finish the interview." : ""}</p>
      </header>

      {state.problems.map((p, i) => (
        <section key={p.slug} className="space-y-3">
          <div className="space-y-1">
            <h2>{p.title}</h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Difficulty level={p.difficulty} />
              <a href={leetcodeUrl(p.slug)} target="_blank" rel="noopener noreferrer" className="link inline-flex min-h-9 items-center">
                Open on LeetCode
              </a>
            </div>
          </div>
          <fieldset className="panel max-w-xl divide-y">
            <legend className="sr-only">Interviewer checklist for {p.title}</legend>
            {CHECKLIST.map((item, j) => (
              <label key={item} className="flex min-h-11 cursor-pointer items-center gap-3 px-4 py-2">
                <input type="checkbox" checked={p.checked[j] ?? false} onChange={() => onCheck(i, j)} className="size-4 shrink-0 accent-brand" />
                {item}
              </label>
            ))}
          </fieldset>
        </section>
      ))}

      <div className="flex flex-wrap gap-2">
        <Button onClick={onFinish}>Finish interview</Button>
        <ConfirmDiscard trigger="Abandon" title="Abandon this interview?" description="Nothing from it will be saved." onConfirm={onAbandon} />
      </div>
    </div>
  );
}
