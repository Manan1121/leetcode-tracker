"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { loginSchema } from "@/lib/validations/auth";
import { Field, FormError } from "./field";
import { GoogleButton } from "./GoogleButton";
import { safePath } from "./safe-path";

export function LoginForm({ googleEnabled, callbackUrl, initialError }: { googleEnabled: boolean; callbackUrl?: string; initialError?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState(initialError);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = loginSchema.safeParse(form);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as keyof typeof errors] ??= issue.message;
      setErrors(next);
      document.getElementById(next.email ? "email" : "password")?.focus();
      return;
    }
    setErrors({});
    setFormError(undefined);
    setLoading(true);
    try {
      const result = await signIn("credentials", { email: form.email.toLowerCase(), password: form.password, redirect: false });
      if (!result || result.error) {
        setFormError("That email and password don't match an account.");
        return;
      }
      toast.success("Welcome back");
      router.push(safePath(callbackUrl, window.location.origin));
      router.refresh();
    } catch {
      setFormError("Sign in didn't work. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {formError && <FormError id="form-error">{formError}</FormError>}
      {googleEnabled && <GoogleButton callbackUrl={callbackUrl} disabled={loading} />}
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          required
          disabled={loading}
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          error={errors.email}
          describedBy={formError ? "form-error" : undefined}
        />
        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          disabled={loading}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          error={errors.password}
          describedBy={formError ? "form-error" : undefined}
        />
        <Link href="/forgot" className="link inline-block py-1 text-sm">Forgot your password?</Link>
        <Button type="submit" className="h-11 w-full" disabled={loading}>
          {loading ? "Signing in" : "Sign in"}
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        New here? <Link href="/register" className="link inline-block py-2">Create an account</Link>
      </p>
    </div>
  );
}
