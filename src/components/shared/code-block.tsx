"use client";

import { useEffect, useState } from "react";

/** Highlighted code. Plain text shows at once; colour arrives when the highlighter loads. */
export function CodeBlock({ code, language }: { code: string; language: string }) {
  const [html, setHtml] = useState<string | null>(null);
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

  const box = "overflow-x-auto rounded-lg border bg-background p-4 font-mono text-sm leading-relaxed";
  // Shiki escapes the code it is given, so this markup is safe to insert.
  return html ? <div className={box} dangerouslySetInnerHTML={{ __html: html }} /> : <pre className={box}><code>{code}</code></pre>;
}
