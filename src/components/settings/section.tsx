"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, errorText } from "@/lib/client";

export function Section({ id, title, description, children }: { id: string; title: string; description?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-x-10 gap-y-4 border-t py-8 md:grid-cols-[16rem_minmax(0,1fr)]">
      <div className="space-y-2">
        <h2 id={id}>{title}</h2>
        {description && <div className="max-w-[60ch] text-sm text-muted-foreground">{description}</div>}
      </div>
      <div className="max-w-md min-w-0 space-y-5">{children}</div>
    </section>
  );
}

/** PATCHes the changed fields, then reloads the server's view of them. */
export function useSave() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const save = async (changes: object, message: string): Promise<boolean> => {
    setSaving(true);
    try {
      await api("/api/settings", { method: "PATCH", body: changes });
      toast.success(message);
      router.refresh();
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    } finally {
      setSaving(false);
    }
  };
  return { save, saving };
}

/** Only the values that differ from what is stored. */
export function changed<T extends object>(next: T, stored: T): Partial<T> {
  return Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== stored[key as keyof T])) as Partial<T>;
}

export function SaveButton({ saving, dirty, children }: { saving: boolean; dirty: boolean; children: React.ReactNode }) {
  return (
    <Button type="submit" disabled={saving || !dirty}>
      {saving ? "Saving" : children}
    </Button>
  );
}
