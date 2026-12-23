"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { api, errorText, plural } from "@/lib/client";

/** Quietly brings in new LeetCode solves when Today opens, showing a subtle inline pill while checking. */
export function SyncOnOpen({ stale }: { stale: boolean }) {
  const router = useRouter();
  const started = useRef(false);
  const [syncing, setSyncing] = useState(stale);

  useEffect(() => {
    if (!stale || started.current) return;
    started.current = true;
    setSyncing(true);
    api<{ imported: number; mayHaveMissed: boolean }>("/api/sync", { method: "POST" })
      .then(({ imported, mayHaveMissed }) => {
        if (mayHaveMissed) toast.warning("LeetCode only shows your last 20 solves, so some older ones may be missing. Log them by hand.");
        if (imported > 0) {
          toast.success(`${plural(imported, "solve")} added from LeetCode`);
          router.refresh();
        }
      })
      .catch((error) => toast.error(`LeetCode sync didn't work. ${errorText(error)}`))
      .finally(() => setSyncing(false));
  }, [stale, router]);

  if (!syncing) return null;
  return (
    <span role="status" className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
      <RefreshCw aria-hidden className="size-3 animate-spin" /> Syncing LeetCode…
    </span>
  );
}
