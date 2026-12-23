import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="space-y-4">
      <h1>There&apos;s nothing at this address</h1>
      <p className="max-w-[60ch] text-muted-foreground">The link may be old, or the problem may have been removed from your library.</p>
      <Button asChild><Link href="/">Go to the start page</Link></Button>
    </div>
  );
}
