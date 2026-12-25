"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { api, errorText, plural } from "@/lib/client";
import { cn } from "@/lib/utils";

const TAB_RETURN_SYNC_MS = 60_000;
const TAB_RETURN_REFRESH_MS = 10_000;

/**
 * Syncs LeetCode solves when Today opens, when returning from a LeetCode tab,
 * and on manual click so new solves appear right away.
 */
export function SyncOnOpen({ connected, stale }: { connected: boolean; stale: boolean }) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const busy = useRef(false);
  const lastSyncAt = useRef(stale ? 0 : Date.now());
  const hiddenAt = useRef<number | null>(null);

  const sync = useCallback(
    async (manual: boolean) => {
      if (!connected || busy.current) return;
      busy.current = true;
      setSyncing(true);
      try {
        const { imported, mayHaveMissed, totalSeen } = await api<{
          imported: number;
          mayHaveMissed: boolean;
          totalSeen?: number;
        }>("/api/sync", { method: "POST" });
        lastSyncAt.current = Date.now();
        if (mayHaveMissed) {
          toast.warning("LeetCode only shows your last 20 solves, so some older ones may be missing. Log them by hand.");
        }
        if (imported > 0) {
          toast.success(`${plural(imported, "solve")} added from LeetCode`);
          router.refresh();
        } else if (manual) {
          if (totalSeen === 0) {
            toast.warning("LeetCode returned 0 recent accepted solves. Make sure recent submissions are public on your LeetCode profile.");
          } else {
            toast.success("Already up to date with LeetCode");
          }
          router.refresh();
        }
      } catch (error) {
        toast.error(`LeetCode sync didn't work. ${errorText(error)}`);
      } finally {
        busy.current = false;
        setSyncing(false);
      }
    },
    [connected, router]
  );

  useEffect(() => {
    if (connected && stale) void sync(false);
  }, [connected, stale, sync]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== "visible") {
        hiddenAt.current = Date.now();
        return;
      }
      const now = Date.now();
      const away = hiddenAt.current ? now - hiddenAt.current : 0;
      hiddenAt.current = null;
      // Refresh server state when returning from another tab (e.g. after the extension logged a solve on LeetCode).
      if (away >= TAB_RETURN_REFRESH_MS) router.refresh();
      if (connected && now - lastSyncAt.current >= TAB_RETURN_SYNC_MS) void sync(false);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [connected, router, sync]);

  if (!connected) {
    return (
      <Link
        href="/settings#leetcode"
        className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        Connect LeetCode
      </Link>
    );
  }

  return (
    <button
      type="button"
      disabled={syncing}
      onClick={() => void sync(true)}
      className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground disabled:cursor-default"
    >
      <RefreshCw aria-hidden className={cn("size-3", syncing && "animate-spin")} />
      <span role={syncing ? "status" : undefined}>{syncing ? "Syncing LeetCode…" : "Sync LeetCode"}</span>
    </button>
  );
}
