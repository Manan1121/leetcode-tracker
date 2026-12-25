"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api, errorText } from "@/lib/client";
import { forgotSchema } from "@/lib/validations/auth";
import { Field, FormError } from "./field";

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = forgotSchema.safeParse({ email });
    setError(parsed.error?.issues[0].message);
    setFormError(undefined);
    if (!parsed.success) return document.getElementById("email")?.focus();
    setBusy(true);
    try {
      await api("/api/auth/forgot", { body: parsed.data });
      setSentTo(parsed.data.email);
    } catch (e) {
      setFormError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <div role="status" className="space-y-4">
        <p>If <strong className="break-all">{sentTo}</strong> has an account, a link is on its way. It works for one hour. Check your spam folder if you don&apos;t see it.</p>
        <Button variant="outline" onClick={() => setSentTo(undefined)}>Try another email</Button>
      </div>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {formError && <FormError id="form-error">{formError}</FormError>}
      <Field id="email" label="Email" type="email" autoComplete="email" autoCapitalize="none" required disabled={busy} value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
      <Button type="submit" className="h-11 w-full" disabled={busy}>{busy ? "Sending link" : "Send link"}</Button>
      <Link href="/login" className="link inline-block py-2 text-sm">Back to sign in</Link>
    </form>
  );
}
