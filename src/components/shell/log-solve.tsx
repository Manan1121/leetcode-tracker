"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { GradeButtons } from "@/components/shared/grade-buttons";
import { MistakeChips } from "@/components/shared/mistake-chips";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, errorText, plural } from "@/lib/client";
import type { Grade } from "@/lib/core/memory";
import { LANGUAGES } from "@/lib/languages";

export interface LogTarget {
  slug: string;
  title: string;
}

export function LogSolveDialog({ target, onClose }: { target: LogTarget | null; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      {target && (
        <DialogContent title={target.title} description="Only the rating is needed. It decides when you'll see this again.">
          <LogForm key={target.slug} target={target} onClose={onClose} />
        </DialogContent>
      )}
    </Dialog>
  );
}

const LANGUAGE_KEY = "last-language";

function LogForm({ target, onClose }: { target: LogTarget; onClose: () => void }) {
  const router = useRouter();
  const [grade, setGrade] = useState<Grade | null>(null);
  const [minutes, setMinutes] = useState("");
  const [mistakes, setMistakes] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [solution, setSolution] = useState("");
  const [language, setLanguage] = useState(() => localStorage.getItem(LANGUAGE_KEY) ?? "python");
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grade) return;
    setSaving(true);
    try {
      const saved = await api<{ reviewId: string; interval: number }>("/api/solves", {
        body: { slug: target.slug, grade, minutes: minutes ? Number(minutes) : null, mistakes, notes: notes || null, solution: solution || null, language: solution ? language : undefined },
      });
      localStorage.setItem(LANGUAGE_KEY, language);
      onClose();
      router.refresh();
      toast.success(`Logged ${target.title}. Next look in ${plural(saved.interval, "day")}.`, {
        action: {
          label: "Undo",
          onClick: () =>
            api(`/api/reviews/${saved.reviewId}?undo`, { method: "DELETE" })
              .then(() => router.refresh())
              .catch((error) => toast.error(errorText(error))),
        },
      });
    } catch (error) {
      toast.error(errorText(error));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-6">
      <GradeButtons value={grade} onGrade={setGrade} />
      <div className="space-y-2">
        <Label htmlFor="log-minutes">Minutes it took</Label>
        <Input id="log-minutes" type="number" inputMode="numeric" min={0} max={600} value={minutes} onChange={(e) => setMinutes(e.target.value)} className="w-28" />
      </div>
      <MistakeChips value={mistakes} onChange={setMistakes} />
      <div className="space-y-2">
        <Label htmlFor="log-notes">The key idea, in your words</Label>
        <Textarea id="log-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What would you tell yourself in a month?" />
      </div>
      <details className="group">
        <summary className="cursor-pointer text-sm font-medium">Add your code</summary>
        <div className="mt-3 space-y-3">
          <select aria-label="Language" value={language} onChange={(e) => setLanguage(e.target.value)} className="h-10 rounded-lg border border-input/60 bg-card px-3 text-sm">
            {LANGUAGES.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
          <Textarea aria-label="Your code" rows={8} spellCheck={false} value={solution} onChange={(e) => setSolution(e.target.value)} className="max-h-80 overflow-auto font-mono text-sm" />
        </div>
      </details>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={!grade || saving}>{saving ? "Logging" : "Log solve"}</Button>
      </div>
    </form>
  );
}
