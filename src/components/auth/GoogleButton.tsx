"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { FcGoogle } from "react-icons/fc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { errorText } from "@/lib/client";
import { safePath } from "./safe-path";

export function GoogleButton({ callbackUrl, disabled = false }: { callbackUrl?: string; disabled?: boolean }) {
  const [connecting, setConnecting] = useState(false);

  const connect = async () => {
    setConnecting(true);
    try {
      await signIn("google", { callbackUrl: safePath(callbackUrl, window.location.origin) });
    } catch (error) {
      toast.error(errorText(error));
      setConnecting(false);
    }
  };

  return (
    <div className="space-y-5">
      <Button type="button" variant="outline" className="h-11 w-full" onClick={connect} disabled={connecting || disabled}>
        <FcGoogle aria-hidden />
        {connecting ? "Connecting to Google" : "Continue with Google"}
      </Button>
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <span aria-hidden className="h-px flex-1 bg-border" />
        or use email
        <span aria-hidden className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
