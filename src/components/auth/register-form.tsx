"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, errorText } from "@/lib/client";
import { registerSchema } from "@/lib/validations/auth";
import { Field, FormError } from "./field";
import { GoogleButton } from "./GoogleButton";
import { PasswordRules } from "./password-rules";

type Errors = { email?: string; password?: string; confirmPassword?: string };

export function RegisterForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string>();

  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  const mismatch = !!form.confirmPassword && form.password !== form.confirmPassword;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Errors = {};
    const parsed = registerSchema.safeParse(form);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) next[issue.path[0] as "email" | "password"] ??= issue.message;
    }
    if (form.password !== form.confirmPassword) next.confirmPassword = "Passwords don't match.";
    setErrors(next);
    setFormError(undefined);
    const first = (["email", "password", "confirmPassword"] as const).find((key) => next[key]);
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }

    setLoading(true);
    const email = form.email.toLowerCase();
    try {
      await api("/api/auth/register", { body: { email, password: form.password, name: form.name.trim() } });
      toast.success("Account created");
      const result = await signIn("credentials", { email, password: form.password, redirect: false });
      router.push(result?.ok && !result.error ? "/today" : "/login");
      router.refresh();
    } catch (error) {
      setFormError(errorText(error));
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {formError && <FormError id="form-error">{formError}</FormError>}
      {googleEnabled && <GoogleButton disabled={loading} />}
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field id="name" label="Name (optional)" autoComplete="name" disabled={loading} value={form.name} onChange={(e) => set({ name: e.target.value })} />
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          required
          disabled={loading}
          value={form.email}
          onChange={(e) => set({ email: e.target.value })}
          error={errors.email}
          describedBy={formError ? "form-error" : undefined}
        />
        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          disabled={loading}
          value={form.password}
          onChange={(e) => set({ password: e.target.value })}
          error={errors.password}
          hint={<PasswordRules password={form.password} />}
        />
        <Field
          id="confirmPassword"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          required
          disabled={loading}
          value={form.confirmPassword}
          onChange={(e) => {
            set({ confirmPassword: e.target.value });
            setErrors((current) => ({ ...current, confirmPassword: undefined }));
          }}
          error={errors.confirmPassword ?? (mismatch ? "Passwords don't match." : undefined)}
        />
        <Button type="submit" className="h-11 w-full" disabled={loading}>
          {loading ? "Creating account" : "Create account"}
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        Already have an account? <Link href="/login" className="link inline-block py-2">Sign in</Link>
      </p>
    </div>
  );
}
