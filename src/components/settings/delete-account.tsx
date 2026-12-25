"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { Field, FormError } from "@/components/auth/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { api, errorText } from "@/lib/client";
import { Section } from "./section";

export function DeleteSection({ hasPassword }: { hasPassword: boolean }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api("/api/account", { method: "DELETE", body: hasPassword ? { password } : {} });
      await signOut({ callbackUrl: "/" });
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Section id="delete" title="Delete account" description="Removes your account and everything in it. Download your data first if you want a copy.">
      <Button variant="outline" onClick={() => setOpen(true)}>Delete my account</Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          setPassword("");
          setError(undefined);
        }}
      >
        <DialogContent title="Delete your account?" description="Your problems, reviews, notes, lists and mock interviews will be gone for good. This can't be undone.">
          <form onSubmit={submit} className="space-y-5">
            {error && <FormError id="delete-error">{error}</FormError>}
            {hasPassword && (
              <Field id="delete-password" label="Your password" type="password" autoComplete="current-password" required disabled={busy} value={password} onChange={(e) => setPassword(e.target.value)} />
            )}
            <div className="flex justify-end gap-2">
              <DialogClose asChild><Button type="button" variant="outline">Keep my account</Button></DialogClose>
              <Button type="submit" variant="destructive" disabled={busy || (hasPassword && !password)}>{busy ? "Deleting" : "Delete account"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Section>
  );
}
