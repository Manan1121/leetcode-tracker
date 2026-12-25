"use client";

import { useState } from "react";
import { CodeBlock } from "@/components/shared/code-block";
import { Notes } from "@/components/shared/notes";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/client";
import { LANGUAGES, languageName } from "@/lib/languages";
import { useSave } from "./use-save";

const update = (id: string, body: object) => api(`/api/submissions/${id}`, { method: "PATCH", body });

export function NotesEditor({ submissionId, notes }: { submissionId: string; notes: string | null }) {
  const { busy, save } = useSave();
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null || busy) return;
    void save(() => update(submissionId, { notes: draft.trim() ? draft : null }), "Notes saved", () => setDraft(null));
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2>Notes</h2>
        {draft === null && (
          <Button variant="outline" size="sm" className="h-9" onClick={() => setDraft(notes ?? "")}>
            {notes ? "Edit notes" : "Add notes"}
          </Button>
        )}
      </div>
      {draft === null ? (
        notes ? <Notes text={notes} /> : <p className="text-muted-foreground">No notes yet. Write down the idea that unlocks it.</p>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            commit();
          }}
        >
          <Textarea
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                commit();
              }
            }}
            aria-label="Notes, Markdown supported"
            placeholder="Write down the pattern cue, key invariant, and time/space complexity…"
            maxLength={20_000}
            className="min-h-40"
          />
          <div className="flex items-center gap-2">
            <Button type="submit" disabled={busy}>Save notes</Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setDraft(null)}>Cancel</Button>
            <span className="ml-auto hidden text-xs text-muted-foreground sm:inline">⌘+Enter to save</span>
          </div>
        </form>
      )}
    </section>
  );
}

export function CodeEditor({ submissionId, solution, language }: { submissionId: string; solution: string | null; language: string }) {
  const { busy, save } = useSave();
  const [draft, setDraft] = useState<{ solution: string; language: string } | null>(null);
  const languages: (readonly [string, string])[] = LANGUAGES.some(([id]) => id === language) ? [...LANGUAGES] : [...LANGUAGES, [language, language]];

  const commit = () => {
    if (!draft || busy) return;
    const body = { solution: draft.solution.trim() ? draft.solution : null, language: draft.language };
    void save(() => update(submissionId, body), "Code saved", () => setDraft(null));
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2>Code</h2>
        {draft === null && (
          <Button variant="outline" size="sm" className="h-9" onClick={() => setDraft({ solution: solution ?? "", language })}>
            {solution ? "Edit code" : "Add code"}
          </Button>
        )}
      </div>
      {draft === null ? (
        solution ? (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{languageName(language)}</p>
            <CodeBlock code={solution} language={language} />
          </div>
        ) : (
          <p className="text-muted-foreground">No code saved yet.</p>
        )
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            commit();
          }}
        >
          <Select value={draft.language} onValueChange={(value) => setDraft({ ...draft, language: value })}>
            <SelectTrigger aria-label="Language" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {languages.map(([id, name]) => (
                <SelectItem key={id} value={id}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Textarea
            autoFocus
            value={draft.solution}
            onChange={(e) => setDraft({ ...draft, solution: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                commit();
                return;
              }
              if (e.key === "Escape") {
                e.currentTarget.blur();
                return;
              }
              if (e.key === "Tab" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
                e.preventDefault();
                const el = e.currentTarget;
                const start = el.selectionStart;
                const end = el.selectionEnd;
                const next = draft.solution.slice(0, start) + "  " + draft.solution.slice(end);
                setDraft({ ...draft, solution: next });
                requestAnimationFrame(() => {
                  el.selectionStart = el.selectionEnd = start + 2;
                });
              }
            }}
            aria-label="Code"
            maxLength={50_000}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            className="min-h-60 font-mono text-sm"
          />
          <div className="flex items-center gap-2">
            <Button type="submit" disabled={busy}>Save code</Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setDraft(null)}>Cancel</Button>
            <span className="ml-auto hidden text-xs text-muted-foreground sm:inline">Tab indents · Esc leaves editor · ⌘+Enter saves</span>
          </div>
        </form>
      )}
    </section>
  );
}
