"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api, errorText } from "@/lib/client";
import { Debrief } from "./debrief";
import type { MockProblem } from "./pick";
import { Running } from "./running";
import { elapsedMinutes, finishSession, minutesValue, shouldLog, startSession, type SessionProblem } from "./session";
import { Setup } from "./setup";
import { useMockState } from "./store";

export function MockInterview({ userId, problems, history }: { userId: string; problems: MockProblem[]; history: React.ReactNode }) {
  const router = useRouter();
  const [state, update] = useMockState(`mock-interview:${userId}`);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // State updates lag behind a fast second click; a ref doesn't.
  const busy = useRef(false);

  const patch = (index: number, change: (p: SessionProblem) => Partial<SessionProblem>) =>
    update((s) => s && { ...s, problems: s.problems.map((p, i) => (i === index ? { ...p, ...change(p) } : p)) });

  const save = async () => {
    if (!state || busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      for (const [i, p] of state.problems.entries()) {
        if (p.saved || !shouldLog(p)) continue;
        await api("/api/solves", { body: { slug: p.slug, grade: p.grade, kind: "mock", minutes: minutesValue(p), mistakes: p.mistakes } });
        // Remembered at once, so a retry skips it.
        patch(i, () => ({ saved: true }));
      }
      await api("/api/mocks", {
        body: {
          minutes: elapsedMinutes(state, Date.now()),
          results: state.problems.map((p) => ({ slug: p.slug, title: p.title, outcome: p.outcome, minutes: minutesValue(p) })),
        },
      });
      setLeaving(true);
      update(() => null);
      toast.success("Mock interview saved");
      router.push("/progress");
      router.refresh();
    } catch (error) {
      toast.error(errorText(error));
      setSaving(false);
      busy.current = false;
    }
  };

  if (leaving || state === undefined) {
    return (
      <div className="animate-pulse space-y-6" role="status" aria-label="Loading">
        <div className="h-10 w-64 max-w-full rounded-lg bg-muted" />
        <div className="h-64 max-w-md rounded-xl bg-muted" />
      </div>
    );
  }
  if (state === null) return <Setup problems={problems} history={history} onStart={(picks, minutes) => update(() => startSession(picks, minutes, Date.now()))} />;
  if (state.finishedAt === null) {
    return (
      <Running
        state={state}
        onCheck={(problem, item) => patch(problem, (p) => ({ checked: p.checked.map((c, j) => (j === item ? !c : c)) }))}
        onFinish={() => {
          update((s) => s && finishSession(s, Date.now()));
          window.scrollTo(0, 0);
        }}
        onAbandon={() => update(() => null)}
      />
    );
  }
  return <Debrief state={state} saving={saving} onChange={(i, change) => patch(i, () => change)} onSave={save} onDiscard={() => update(() => null)} />;
}
