"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changed, SaveButton, Section, useSave } from "./section";

export function AccountSection({ name, email }: { name: string | null; email: string }) {
  const { save, saving } = useSave();
  const { update } = useSession();
  const [value, setValue] = useState(name ?? "");
  const changes = changed({ name: value.trim() || null }, { name });

  return (
    <Section id="account" title="Account">
      <form
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await save(changes, "Name saved")) {
            setValue(value.trim());
            // The header avatar reads the name from the session.
            await update({ name: changes.name });
          }
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="account-name">Name</Label>
          <Input id="account-name" value={value} maxLength={80} autoComplete="name" onChange={(e) => setValue(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="account-email">Email</Label>
          <Input id="account-email" type="email" value={email} readOnly className="bg-muted text-muted-foreground" />
        </div>
        <SaveButton saving={saving} dirty={Object.keys(changes).length > 0}>Save name</SaveButton>
      </form>
    </Section>
  );
}
