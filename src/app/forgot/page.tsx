import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { ForgotForm } from "@/components/auth/forgot-form";

export const metadata: Metadata = { title: "Forgot your password" };

export default function ForgotPage() {
  return (
    <AuthPage title="Forgot your password?" intro="Enter your email and we'll send you a link to choose a new one.">
      <ForgotForm />
    </AuthPage>
  );
}
