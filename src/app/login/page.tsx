import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { googleEnabled } from "@/components/auth/config";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Sign in" };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const error = first(params.error);

  return (
    <AuthPage title="Sign in">
      <LoginForm
        googleEnabled={googleEnabled()}
        callbackUrl={first(params.callbackUrl)}
        initialError={
          error &&
          (error === "OAuthAccountNotLinked"
            ? "That email already has a password here. Sign in with it instead."
            : "Sign in didn't work. Try again.")
        }
      />
    </AuthPage>
  );
}
