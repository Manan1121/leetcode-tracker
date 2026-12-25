"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { api, errorText } from "@/lib/client";

export function RemoveProblem({ submissionId, title }: { submissionId: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"reset" | "remove" | null>(null);

  const reset = async () => {
    setBusy("reset");
    try {
      await api("/api/submissions/bulk", { body: { ids: [submissionId], action: "reset" } });
      toast.success("Progress reset — due today with notes and code kept");
      router.refresh();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy("remove");
    try {
      await api(`/api/submissions/${submissionId}`, { method: "DELETE" });
      toast.success("Removed from library");
      router.replace("/library");
      router.refresh();
    } catch (error) {
      toast.error(errorText(error));
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 border-t pt-6">
      <Button variant="outline" disabled={busy !== null} onClick={() => void reset()}>
        <RotateCcw className="size-4" />
        {busy === "reset" ? "Resetting…" : "Reset progress"}
      </Button>
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline" className="text-destructive hover:text-destructive" disabled={busy !== null}>
            <Trash2 className="size-4" /> Remove from library
          </Button>
        </DialogTrigger>
        <DialogContent title={`Remove ${title}?`} description="Its review history, notes and code are deleted too. This can't be undone.">
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline" autoFocus>Cancel</Button>
            </DialogClose>
            <Button variant="destructive" disabled={busy !== null} onClick={() => void remove()}>
              Remove from library
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
