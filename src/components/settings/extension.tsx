"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorText } from "@/lib/client";
import { Section } from "./section";

export interface Connection {
  id: string;
  browser: string;
  lastUsed: string;
}

export function ExtensionSection({ connections }: { connections: Connection[] }) {
  const router = useRouter();
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // The extension uses the code in another tab; show the result on return.
  const count = connections.length;
  useEffect(() => {
    if (!code) return;
    const check = () => router.refresh();
    window.addEventListener("focus", check);
    return () => window.removeEventListener("focus", check);
  }, [code, router]);
  const [seen, setSeen] = useState(count);
  if (seen !== count) {
    setSeen(count);
    if (count > seen) setCode(null);
  }

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const create = () =>
    run(async () => {
      const { token } = await api<{ token: string }>("/api/extension/connections", { method: "POST" });
      setCode(`${window.location.origin}#${token}`);
    });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code!);
      toast.success("Code copied");
    } catch {
      input.current?.select();
      toast.error("Couldn't copy it for you. It's selected, so copy it with your keyboard.");
    }
  };

  const disconnect = (connection: Connection) =>
    run(async () => {
      await api(`/api/extension/connections/${connection.id}`, { method: "DELETE" });
      toast.success(`${connection.browser} disconnected`);
      router.refresh();
    });

  return (
    <Section
      id="extension"
      title="Browser extension"
      description="Logs each solve as LeetCode accepts it, with your code, failed attempts and time, and lets you rate it on the spot."
    >
      {connections.length > 0 && (
        <ul className="panel divide-y">
          {connections.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{c.browser}</p>
                <p className="text-sm text-muted-foreground">Last used {c.lastUsed}</p>
              </div>
              <Button variant="ghost" size="sm" disabled={busy} aria-label={`Disconnect ${c.browser}`} onClick={() => void disconnect(c)}>
                Disconnect
              </Button>
            </li>
          ))}
        </ul>
      )}
      {code ? (
        <div className="space-y-2">
          <Label htmlFor="extension-code">Connection code</Label>
          <div className="flex gap-2">
            <Input ref={input} id="extension-code" readOnly value={code} onFocus={(e) => e.target.select()} aria-describedby="extension-code-help" className="font-mono text-sm" />
            <Button type="button" className="h-11" onClick={() => void copy()}>Copy</Button>
          </div>
          <p id="extension-code-help" className="text-sm text-muted-foreground">
            Paste it into the extension. It works for one browser and is shown only once. Treat it like a password: it lets that browser add solves.
          </p>
        </div>
      ) : (
        <Button type="button" variant={connections.length > 0 ? "outline" : "default"} disabled={busy} onClick={() => void create()}>
          {connections.length > 0 ? "Connect another browser" : "Create connection code"}
        </Button>
      )}
      <details className="text-sm">
        <summary className="w-fit cursor-pointer font-semibold">How to install it</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
          <li>Open chrome://extensions in Chrome, Edge or Brave.</li>
          <li>Turn on Developer mode.</li>
          <li>Choose Load unpacked, and select the “extension” folder inside the tracker’s project folder.</li>
          <li>Paste a connection code on the page that opens.</li>
        </ol>
      </details>
    </Section>
  );
}
