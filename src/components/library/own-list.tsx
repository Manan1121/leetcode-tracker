"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText, plural } from "@/lib/client";
import type { StudyListData } from "@/server/lists";
import { ProblemRows } from "./problem-rows";

interface Added {
  added: number;
  unknown: string[];
  unchecked: string[];
}

const some = (labels: string[]) => labels.slice(0, 5).join(", ") + (labels.length > 5 ? ` and ${labels.length - 5} more` : "");

function report({ added, unknown, unchecked }: Added) {
  toast.success(added ? `${plural(added, "problem")} added` : "Those were already on the list");
  if (unknown.length > 0) toast.warning(`Not found on LeetCode: ${some(unknown)}.`, { duration: 12_000 });
  if (unchecked.length > 0) toast.warning(`LeetCode isn't answering, so these weren't added: ${some(unchecked)}. Add them again later.`, { duration: 12_000 });
}

const HELP = "Links, numbers or titles, one per line. You can paste a whole list from anywhere.";

export function AddListDialog({ open, onOpenChange, onAdded }: { open: boolean; onOpenChange: (open: boolean) => void; onAdded: (id: string) => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api<Added & { id: string }>("/api/lists", { body: { name, text } });
      report(result);
      onAdded(result.id);
      onOpenChange(false);
      setName("");
      setText("");
      router.refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Add your own list" description="For a company, a course, or anything you're working through.">
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="list-name">Name</Label>
            <Input id="list-name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="For example, a company name" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="list-problems">Problems</Label>
            <Textarea id="list-problems" required value={text} onChange={(e) => setText(e.target.value)} aria-describedby="list-help" className="max-h-[40vh] min-h-40" />
            <p id="list-help" className="text-sm text-muted-foreground">{HELP}</p>
          </div>
          {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <DialogClose asChild><Button type="button" variant="ghost">Cancel</Button></DialogClose>
            <Button type="submit" disabled={busy}>{busy ? "Finding problems" : "Add list"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function OwnList({ list, solved, onDeleted }: { list: StudyListData; solved: ReadonlySet<string>; onDeleted: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(list.focus);
  const [more, setMore] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const path = `/api/lists/${list.id}`;

  const run = async (task: () => Promise<void>, onFail?: () => void) => {
    setBusy(true);
    try {
      await task();
      router.refresh();
    } catch (error) {
      onFail?.();
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="panel flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-5">
        <label className="flex min-w-0 flex-1 basis-72 cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={focused}
            disabled={busy}
            onChange={(e) => {
              const focus = e.target.checked;
              setFocused(focus);
              void run(async () => {
                await api(path, { method: "PATCH", body: { focus } });
                toast.success(focus ? `Today now uses only ${list.name}` : "Today is back to general practice");
              }, () => setFocused(!focus));
            }}
            className="mt-1 size-4 shrink-0 accent-brand"
          />
          <span>
            <span className="font-semibold">Use only this list for my daily plan</span>
            <span className="block text-sm text-muted-foreground">Company-only mode: new questions and reviews stay in this list. Turn off for general practice.</span>
          </span>
        </label>
        <div className="flex gap-1">
          <Button variant="outline" size="sm" onClick={() => setMore("")}>Add problems</Button>
          <Button variant="ghost" size="sm" onClick={() => setDeleting(true)}>Delete list</Button>
        </div>
      </div>

      {list.problems.length > 0 ? (
        <div className="panel overflow-hidden [&>ul]:border-t-0">
          <ProblemRows
            problems={list.problems}
            solved={solved}
            onRemove={(p) =>
              void run(async () => {
                await api(path, { method: "PATCH", body: { remove: p.slug } });
                toast.success(`${p.title} removed from ${list.name}`, {
                  action: { label: "Undo", onClick: () => void run(async () => void (await api(path, { method: "PATCH", body: { text: `https://leetcode.com/problems/${p.slug}/` } }))) },
                });
              })
            }
          />
        </div>
      ) : (
        <p className="text-muted-foreground">This list is empty. Choose Add problems to fill it.</p>
      )}

      <Dialog open={more !== null} onOpenChange={(open) => !open && setMore(null)}>
        <DialogContent title={`Add to ${list.name}`}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                report(await api<Added>(path, { method: "PATCH", body: { text: more ?? "" } }));
                setMore(null);
              });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="more-problems">Problems</Label>
              <Textarea id="more-problems" required value={more ?? ""} onChange={(e) => setMore(e.target.value)} aria-describedby="more-help" className="max-h-[40vh] min-h-32" />
              <p id="more-help" className="text-sm text-muted-foreground">{HELP}</p>
            </div>
            <div className="flex justify-end gap-2">
              <DialogClose asChild><Button type="button" variant="ghost">Cancel</Button></DialogClose>
              <Button type="submit" disabled={busy}>{busy ? "Finding problems" : "Add problems"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleting} onOpenChange={setDeleting}>
        <DialogContent title={`Delete ${list.name}?`} description="Only the list goes. Problems you've solved stay in your library. This can't be undone.">
          <div className="flex justify-end gap-2">
            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await api(path, { method: "DELETE" });
                  toast.success(`${list.name} deleted`);
                  setDeleting(false);
                  onDeleted();
                })
              }
            >
              Delete list
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
