"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";

export function ConfirmDiscard({ trigger, title, description, disabled, onConfirm }: { trigger: string; title: string; description: string; disabled?: boolean; onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" disabled={disabled}>{trigger}</Button>
      </DialogTrigger>
      <DialogContent title={title} description={description}>
        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="outline">Keep going</Button>
          </DialogClose>
          <Button variant="destructive" onClick={() => { setOpen(false); onConfirm(); }}>{trigger}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
