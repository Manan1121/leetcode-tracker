"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { runSync, useCommands } from "@/components/shell/command";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorText } from "@/lib/client";

export function FirstSteps({ hasDate, dailyMinutes }: { hasDate: boolean; dailyMinutes: number }) {
  const router = useRouter();
  const { openFinder } = useCommands();
  const [username, setUsername] = useState("");
  const [date, setDate] = useState("");
  const [minutes, setMinutes] = useState(String(dailyMinutes));
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api("/api/settings", {
        method: "PATCH",
        body: {
          ...(username.trim() ? { leetcodeUsername: username.trim() } : {}),
          ...(date ? { interviewDate: date } : {}),
          dailyMinutes: Number(minutes),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      });
      if (username.trim()) await runSync(router.refresh);
      else {
        toast.success("Plan updated");
        router.refresh();
      }
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="panel p-5 sm:p-6">
      <h2>Fit this plan to you</h2>
      <p className="mt-1 max-w-[60ch] text-muted-foreground">
        Connect LeetCode and your solves log themselves. It reads your public profile, so no password is needed.
      </p>
      <form onSubmit={save} className="mt-5 grid items-end gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="fs-user">LeetCode username</Label>
          <Input id="fs-user" value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        </div>
        {!hasDate && (
          <div className="space-y-2">
            <Label htmlFor="fs-date">Interview date, if you have one</Label>
            <Input id="fs-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="fs-min">Minutes per day</Label>
          <Input id="fs-min" type="number" min={10} max={480} required value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2 sm:col-span-3">
          <Button type="submit" disabled={saving}>{saving ? "Building your plan" : "Build my plan"}</Button>
          <Button type="button" variant="ghost" onClick={openFinder}>Log a solve by hand</Button>
        </div>
      </form>
    </section>
  );
}
