"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { Field } from "@/components/auth/field";
import { PasswordRules } from "@/components/auth/password-rules";
import { Button } from "@/components/ui/button";
import { api, errorText } from "@/lib/client";
import { changePasswordSchema } from "@/lib/validations/auth";
import { Section } from "./section";

export function PasswordSection({ email, hasPassword }: { email: string; hasPassword: boolean }) {
  const [form, setForm] = useState({ current: "", password: "" });
  const [errors, setErrors] = useState<{ current?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);

  if (!hasPassword) {
    return (
      <Section id="password-section" title="Password">
        <p className="text-muted-foreground">You sign in with Google, so there&apos;s no password here.</p>
      </Section>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = changePasswordSchema.safeParse(form);
    const next: typeof errors = {};
    for (const issue of parsed.error?.issues ?? []) next[issue.path[0] as keyof typeof errors] ??= issue.message;
    setErrors(next);
    if (!parsed.success) return document.getElementById(next.current ? "current-password" : "new-password")?.focus();
    setBusy(true);
    try {
      await api("/api/account/password", { body: form });
      // The change ended every session, this one too, so start a new one here.
      const result = await signIn("credentials", { email, password: form.password, redirect: false });
      if (!result?.ok || result.error) return window.location.assign("/login");
      setForm({ current: "", password: "" });
      toast.success("Password changed");
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section id="password-section" title="Password" description="Changing it signs you out in every other browser. Connected extensions keep working.">
      <form onSubmit={submit} noValidate className="space-y-5">
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <Field id="current-password" label="Current password" type="password" autoComplete="current-password" disabled={busy} value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} error={errors.current} />
        <Field id="new-password" label="New password" type="password" autoComplete="new-password" disabled={busy} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} hint={form.password ? <PasswordRules password={form.password} /> : undefined} />
        <Button type="submit" disabled={busy || !form.current || !form.password}>{busy ? "Saving" : "Change password"}</Button>
      </form>
    </Section>
  );
}
