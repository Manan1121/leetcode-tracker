"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

let lastAnnouncement = "";

/** Highlighted code with an accessible copy action. Plain text shows at once; colour arrives when Shiki loads. */
export function CodeBlock({ code, language }: { code: string; language: string }) {
  const [html, setHtml] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [announcement, setAnnouncement] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let live = true;
    import("shiki")
      .then(async ({ codeToHtml, bundledLanguages }) => {
        const lang = language in bundledLanguages ? language : "text";
        const out = await codeToHtml(code, { lang, themes: { light: "github-light", dark: "github-dark" } });
        if (live) setHtml(out);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [code, language]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    if (!code) return;
    let ok = false;
    try {
      await navigator.clipboard.writeText(code);
      ok = true;
    } catch {
      ok = false;
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    let msg = ok ? "Copied" : "Copy failed";
    if (msg === lastAnnouncement) msg += "\u00A0";
    lastAnnouncement = msg;

    setStatus(ok ? "copied" : "failed");
    setAnnouncement(msg);
    timerRef.current = setTimeout(() => {
      setStatus("idle");
      setAnnouncement("");
    }, 2000);
  };

  const box = "overflow-x-auto rounded-lg border bg-background p-4 pr-14 font-mono text-sm leading-relaxed";
  const active = status !== "idle";

  return (
    <div className="group relative">
      <span className="absolute right-2.5 top-2.5 z-10 inline-flex items-center gap-1.5">
        <span
          role="status"
          className={cn(
            "pointer-events-none rounded-md border bg-card px-2 py-0.5 font-sans text-xs font-medium shadow-xs transition-opacity",
            status === "failed" ? "text-forgot" : "text-foreground",
            announcement ? "opacity-100" : "opacity-0"
          )}
        >
          {announcement}
        </span>
        <button
          type="button"
          aria-label="Copy code"
          onClick={() => void handleCopy()}
          className={cn(
            "inline-flex min-h-8 min-w-8 items-center justify-center rounded-md border bg-card/95 px-2 text-muted-foreground shadow-xs transition-opacity hover:text-foreground focus-visible:opacity-100",
            active ? "opacity-100" : "[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100"
          )}
        >
          {status === "copied" ? (
            <Check aria-hidden className="size-3.5 text-solid" />
          ) : (
            <Copy aria-hidden className="size-3.5" />
          )}
        </button>
      </span>
      {/* Shiki escapes the code it is given, so this markup is safe to insert. */}
      {html ? <div className={box} dangerouslySetInnerHTML={{ __html: html }} /> : <pre className={box}><code>{code}</code></pre>}
    </div>
  );
}
