import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { googleEnabled } from "@/components/auth/config";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Create account" };

// Read the Google configuration when the page is requested, not when it is built.
export const dynamic = "force-dynamic";

export default function RegisterPage() {
  return (
    <AuthPage title="Create account">
      <RegisterForm googleEnabled={googleEnabled()} />
    </AuthPage>
  );
}
