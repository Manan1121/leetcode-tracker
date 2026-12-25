"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { Settings } from "./settings-form";
import { changed, SaveButton, Section, useSave } from "./section";
import { useMounted } from "./use-mounted";

const SELECT = "h-11 w-full rounded-lg border border-input bg-card px-3 text-base";
const hourLabel = (hour: number) => `${hour % 12 || 12}:00 ${hour < 12 ? "AM" : "PM"}`;

export function RemindersSection({ settings, hourly }: { settings: Settings; hourly: boolean }) {
  const { save, saving } = useSave();
  const mounted = useMounted();
  const stored = {
    emailNotifications: settings.emailNotifications,
    reviewHour: settings.reviewHour,
    weeklySummary: settings.weeklySummary,
    timezone: settings.timezone,
  };
  const [form, setForm] = useState(stored);
  const set = (patch: Partial<typeof stored>) => setForm((current) => ({ ...current, ...patch }));
  const changes = changed(form, stored);

  // The server's list of zones can differ from the browser's, so fill it in after hydration.
  const known = mounted ? Intl.supportedValuesOf("timeZone") : [];
  const zones = known.includes(form.timezone) ? known : [form.timezone, ...known];

  return (
    <Section id="reminders" title="Reminders" description={<p>Sent to {settings.email}. Your time zone also decides when a new day starts in your plan.</p>}>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save(changes, "Reminders saved");
        }}
      >
        <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm font-medium">
          <input type="checkbox" className="size-5 accent-brand" checked={form.emailNotifications} onChange={(e) => set({ emailNotifications: e.target.checked })} />
          Daily email with today&apos;s plan
        </label>
        <div className="space-y-2">
          <Label htmlFor="review-hour">Send the daily email at</Label>
          <select id="review-hour" className={`${SELECT} max-w-40`} value={form.reviewHour} onChange={(e) => set({ reviewHour: Number(e.target.value) })} aria-describedby={hourly ? undefined : "review-hour-hint"}>
            {Array.from({ length: 24 }, (_, hour) => (
              <option key={hour} value={hour}>{hourLabel(hour)}</option>
            ))}
          </select>
          {!hourly && (
            <p id="review-hour-hint" className="text-sm text-muted-foreground">
              This server sends once a day at a fixed time, so the hour isn&apos;t applied yet.
            </p>
          )}
        </div>
        <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm font-medium">
          <input type="checkbox" className="size-5 accent-brand" checked={form.weeklySummary} onChange={(e) => set({ weeklySummary: e.target.checked })} />
          Weekly summary on Mondays
        </label>
        <div className="space-y-2">
          <Label htmlFor="timezone">Time zone</Label>
          <select id="timezone" className={SELECT} value={form.timezone} onChange={(e) => set({ timezone: e.target.value })}>
            {zones.map((zone) => (
              <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>
            ))}
          </select>
          <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => set({ timezone: Intl.DateTimeFormat().resolvedOptions().timeZone })}>
            Use this device&apos;s time zone
          </Button>
        </div>
        <SaveButton saving={saving} dirty={Object.keys(changes).length > 0}>Save reminders</SaveButton>
      </form>
    </Section>
  );
}
