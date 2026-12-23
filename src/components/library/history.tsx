"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { CodeBlock } from "@/components/shared/code-block";
import { GradeButtons } from "@/components/shared/grade-buttons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { api, errorText, plural } from "@/lib/client";
import { formatDay } from "@/lib/core/dates";
import { GRADES, type Grade } from "@/lib/core/memory";
import { mistakeLabel } from "@/lib/core/mistakes";
import type { HistoryEvent } from "@/server/library";
import { useSave } from "./use-save";

const KIND = { solve: "Solved", resolve: "Solved again", recall: "Recalled", mock: "Mock interview" };
const longDay = (key: string) => formatDay(key, { month: "short", day: "numeric", year: "numeric" });
const gradeLabel = (grade: Grade) => GRADES.find((g) => g.grade === grade)!.label;

export function History({ events, language }: { events: HistoryEvent[]; language: string }) {
  return (
    <section className="space-y-3">
      <h2>History</h2>
      <ul className="panel divide-y">
        {events.map((event) => (
          <Entry key={event.id} event={event} language={language} only={events.length === 1} />
        ))}
      </ul>
    </section>
  );
}

function Entry({ event, language, only }: { event: HistoryEvent; language: string; only: boolean }) {
  const router = useRouter();
  const { busy, save } = useSave();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const name = `${KIND[event.kind].toLowerCase()} on ${longDay(event.day)}`;
  const path = `/api/reviews/${event.id}`;

  const rate = (grade: Grade) =>
    save(() => api(path, { method: "PATCH", body: { grade } }), event.confirmed ? "Grade changed" : "Rating saved", () => setEditing(false));

  const remove = async () => {
    setDeleting(true);
    try {
      await api(path, { method: "DELETE" });
      toast.success("Review deleted");
      setConfirming(false);
      // The last entry takes the problem with it, so this page no longer exists.
      if (only) router.replace("/library");
      router.refresh();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <li className="space-y-3 px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-64">
          <p className="flex flex-wrap gap-x-3">
            <span className="font-semibold">{longDay(event.day)}</span>
            <span>{KIND[event.kind]}</span>
          </p>
          <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
            <span>{event.confirmed ? gradeLabel(event.grade) : `Not rated yet, counted as ${gradeLabel(event.grade)}`}</span>
            {event.minutes !== null && <span>{plural(event.minutes, "minute")}</span>}
            {event.failedAttempts !== null && <span>{event.failedAttempts ? plural(event.failedAttempts, "failed attempt") : "First try"}</span>}
            {event.mistakes.length > 0 && <span>{event.mistakes.map(mistakeLabel).join(", ")}</span>}
          </p>
          {event.notes && <p className="mt-1 text-sm break-words whitespace-pre-wrap">{event.notes}</p>}
        </div>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-9"
            aria-expanded={editing}
            aria-label={`${event.confirmed ? "Change grade" : "Rate"}: ${name}`}
            onClick={() => setEditing((v) => !v)}
          >
            {event.confirmed ? "Change grade" : "Rate"}
          </Button>
          <Button variant="ghost" size="sm" className="h-9" aria-label={`Delete review: ${name}`} onClick={() => setConfirming(true)}>
            Delete
          </Button>
        </div>
      </div>
      {event.code && (
        <details>
          <summary className="w-fit cursor-pointer text-sm font-semibold">Code from this solve</summary>
          <div className="mt-2">
            <CodeBlock code={event.code} language={language} />
          </div>
        </details>
      )}
      {editing && (
        <div className="max-w-md">
          <GradeButtons compact value={event.confirmed ? event.grade : null} onGrade={(g) => void rate(g)} disabled={busy} label={`Grade for ${name}`} />
        </div>
      )}
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent
          title="Delete this review?"
          description={
            only
              ? "This is the only entry, so the problem, its notes and its code leave your library too. This can't be undone."
              : `The entry for ${longDay(event.day)} is removed and the schedule is worked out again. This can't be undone.`
          }
        >
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button variant="destructive" disabled={deleting} onClick={() => void remove()}>Delete review</Button>
          </div>
        </DialogContent>
      </Dialog>
    </li>
  );
}
