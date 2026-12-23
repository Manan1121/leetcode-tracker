"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { api, errorText } from "@/lib/client";

export function RemoveProblem({ submissionId, title }: { submissionId: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await api(`/api/submissions/${submissionId}`, { method: "DELETE" });
      toast.success("Removed from library");
      router.replace("/library");
      router.refresh();
    } catch (error) {
      toast.error(errorText(error));
      setBusy(false);
    }
  };

  return (
    <div className="border-t pt-6">
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline">Remove from library</Button>
        </DialogTrigger>
        <DialogContent title={`Remove ${title}?`} description="Its review history, notes and code are deleted too. This can't be undone.">
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button variant="destructive" disabled={busy} onClick={() => void remove()}>Remove from library</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
