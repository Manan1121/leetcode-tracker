"use client";

import { Button } from "@/components/ui/button";
import { AccountSection } from "./account";
import { DeleteSection } from "./delete-account";
import { AppearanceSection } from "./appearance";
import { ExtensionSection, type Connection } from "./extension";
import { InterviewSection } from "./interview";
import { LeetCodeSection } from "./leetcode";
import { MemorySection } from "./memory";
import { PasswordSection } from "./password";
import { RemindersSection } from "./reminders";
import { Section } from "./section";

export interface Settings {
  name: string | null;
  email: string;
  hasPassword: boolean;
  interviewDate: string | null;
  dailyMinutes: number;
  desiredRetention: number;
  leetcodeUsername: string | null;
  timezone: string;
  reviewHour: number;
  emailNotifications: boolean;
  weeklySummary: boolean;
}

export function SettingsForm({ settings, today, lastSynced, hourly, connections }: { settings: Settings; connections: Connection[]; today: string; lastSynced: string | null; hourly: boolean }) {
  return (
    <div>
      <InterviewSection interviewDate={settings.interviewDate} dailyMinutes={settings.dailyMinutes} today={today} />
      <LeetCodeSection username={settings.leetcodeUsername} lastSynced={lastSynced} />
      <ExtensionSection connections={connections} />
      <MemorySection retention={settings.desiredRetention} />
      <RemindersSection settings={settings} hourly={hourly} />
      <AppearanceSection />
      <Section id="data" title="Your data" description="Every problem, review and mock interview, as a JSON file.">
        <Button asChild variant="outline">
          <a href="/api/export" download>Download my data</a>
        </Button>
      </Section>
      <AccountSection name={settings.name} email={settings.email} />
      <PasswordSection email={settings.email} hasPassword={settings.hasPassword} />
      <DeleteSection hasPassword={settings.hasPassword} />
    </div>
  );
}
