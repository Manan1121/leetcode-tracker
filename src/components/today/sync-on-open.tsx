"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api, errorText, plural } from "@/lib/client";

/** Quietly brings in new LeetCode solves when Today opens. Speaks up only if something changed or broke. */
export function SyncOnOpen({ stale }: { stale: boolean }) {
  const router = useRouter();
  const started = useRef(false);
  useEffect(() => {
    if (!stale || started.current) return;
    started.current = true;
    api<{ imported: number; mayHaveMissed: boolean }>("/api/sync", { method: "POST" })
      .then(({ imported, mayHaveMissed }) => {
        if (mayHaveMissed) toast.warning("LeetCode only shows your last 20 solves, so some older ones may be missing. Log them by hand.");
        if (imported === 0) return;
        toast.success(`${plural(imported, "solve")} added from LeetCode`);
        router.refresh();
      })
      .catch((error) => toast.error(`LeetCode sync didn't work. ${errorText(error)}`));
  }, [stale, router]);
  return null;
}
