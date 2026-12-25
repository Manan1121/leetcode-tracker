"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { runSync } from "@/components/shell/command";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorText } from "@/lib/client";
import { Section } from "./section";

export function LeetCodeSection({ username, lastSynced }: { username: string | null; lastSynced: string | null }) {
  const router = useRouter();
  const [value, setValue] = useState(username ?? "");
  const [busy, setBusy] = useState<"sync" | "disconnect" | null>(null);
  const next = value.trim();

  const saveAndSync = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!next) return;
    setBusy("sync");
    try {
      if (next !== username) {
        await api("/api/settings", { method: "PATCH", body: { leetcodeUsername: next } });
        setValue(next);
        router.refresh();
      }
      await runSync(router.refresh);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(null);
    }
  };

  const disconnect = async () => {
    setBusy("disconnect");
    try {
      await api("/api/settings", { method: "PATCH", body: { leetcodeUsername: null } });
      setValue("");
      toast.success("LeetCode disconnected");
      router.refresh();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Section
      id="leetcode"
      title="LeetCode"
      description="Only your public profile is read, so no password is needed. LeetCode shows just your latest 20 accepted solves."
    >
      <form onSubmit={saveAndSync} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="leetcode-username">LeetCode username</Label>
          <Input
            id="leetcode-username"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            aria-describedby="leetcode-status"
          />
          <p id="leetcode-status" className="text-sm text-muted-foreground">
            {!username ? "Not connected." : lastSynced ? `Last synced ${lastSynced}.` : "Not synced yet."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy !== null || !next}>
            {busy === "sync" ? "Syncing" : "Save and sync"}
          </Button>
          {username && (
            <Button type="button" variant="ghost" disabled={busy !== null} onClick={disconnect} aria-describedby="leetcode-disconnect">
              {busy === "disconnect" ? "Disconnecting" : "Disconnect"}
            </Button>
          )}
        </div>
        {username && (
          <p id="leetcode-disconnect" className="text-sm text-muted-foreground">
            Disconnecting keeps the problems already imported.
          </p>
        )}
      </form>
    </Section>
  );
}
