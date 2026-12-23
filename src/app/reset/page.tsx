import type { Metadata } from "next";
import Link from "next/link";
import { AuthPage } from "@/components/auth/auth-page";
import { ResetForm } from "@/components/auth/reset-form";
import { Button } from "@/components/ui/button";

// The address holds the token, so it mustn't be passed on to other sites.
export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !token) {
    return (
      <AuthPage title="This link is incomplete" intro="Open the link from your email again, or ask for a new one.">
        <Button asChild className="h-11 w-full"><Link href="/forgot">Get a new link</Link></Button>
      </AuthPage>
    );
  }
  return (
    <AuthPage title="Choose a new password" intro="You'll be signed out everywhere else.">
      <ResetForm token={token} />
    </AuthPage>
  );
}
