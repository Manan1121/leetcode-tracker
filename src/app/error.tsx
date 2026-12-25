"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="space-y-4" role="alert">
      <h1>This page didn&apos;t load</h1>
      <p className="max-w-[60ch] text-muted-foreground">Your saved work is safe. Try again, and if it keeps happening, wait a minute first.</p>
      <div className="flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline"><Link href="/">Go to the start page</Link></Button>
      </div>
    </div>
  );
}
