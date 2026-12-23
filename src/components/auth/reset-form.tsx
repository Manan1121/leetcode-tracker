"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signOut } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, errorText } from "@/lib/client";
import { resetSchema } from "@/lib/validations/auth";
import { Field, FormError } from "./field";
import { PasswordRules } from "./password-rules";

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [formError, setFormError] = useState<string>();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = resetSchema.safeParse({ token, password });
    setError(parsed.error?.issues[0].message);
    setFormError(undefined);
    if (!parsed.success) return document.getElementById("password")?.focus();
    setBusy(true);
    try {
      await api("/api/auth/reset", { body: { token, password } });
      // A session left in this browser has just been ended on the server.
      await signOut({ redirect: false });
      toast.success("Password changed. Sign in with the new one.");
      router.replace("/login");
      router.refresh();
    } catch (e) {
      setFormError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {formError && <FormError id="form-error">{formError}</FormError>}
      <Field
        id="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        disabled={busy}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={error}
        hint={<PasswordRules password={password} />}
      />
      <Button type="submit" className="h-11 w-full" disabled={busy}>{busy ? "Saving" : "Save new password"}</Button>
      <Link href="/forgot" className="link inline-block py-2 text-sm">Get a new link</Link>
    </form>
  );
}
