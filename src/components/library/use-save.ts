"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { errorText } from "@/lib/client";

/** Run a change, say what happened, then reload the page data. `after` lands together with the fresh data. */
export function useSave() {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [refreshing, startTransition] = useTransition();

  const save = async (change: () => Promise<unknown>, message: string, after?: () => void) => {
    setSending(true);
    try {
      await change();
      toast.success(message);
      startTransition(() => {
        router.refresh();
        after?.();
      });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSending(false);
    }
  };

  return { busy: sending || refreshing, save };
}
