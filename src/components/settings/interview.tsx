"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changed, SaveButton, Section, useSave } from "./section";

export function InterviewSection({ interviewDate, dailyMinutes, today }: { interviewDate: string | null; dailyMinutes: number; today: string }) {
  const { save, saving } = useSave();
  const [date, setDate] = useState(interviewDate ?? "");
  const [minutes, setMinutes] = useState(String(dailyMinutes));
  const changes = changed({ interviewDate: date || null, dailyMinutes: Number(minutes) }, { interviewDate, dailyMinutes });

  return (
    <Section
      id="interview"
      title="Interview"
      description="The date shapes your plan: more new patterns early, mostly reviews later, and nothing new in the last week."
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save(changes, "Interview plan saved");
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="interview-date">Interview date</Label>
          <div className="flex gap-2">
            <Input id="interview-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-describedby="interview-date-hint" />
            <Button type="button" variant="outline" className="h-11" disabled={!date} onClick={() => setDate("")}>
              Clear date
            </Button>
          </div>
          <p id="interview-date-hint" className="text-sm text-muted-foreground">
            {!date ? "No date: the plan is a steady mix of new problems and reviews." : date < today ? "That date has passed, so the plan is a steady mix." : "Leave empty if you have no date yet."}
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="daily-minutes">Minutes per day</Label>
          <Input id="daily-minutes" type="number" inputMode="numeric" min={10} max={480} step={1} required value={minutes} onChange={(e) => setMinutes(e.target.value)} className="max-w-32" />
        </div>
        <SaveButton saving={saving} dirty={Object.keys(changes).length > 0}>Save interview plan</SaveButton>
      </form>
    </Section>
  );
}
