import Link from "next/link";
import { plural } from "@/lib/client";
import { formatDay } from "@/lib/core/dates";
import type { PastMock } from "@/server/progress";

const OUTCOME = { solved: "Solved", partial: "Partly solved", unsolved: "Not solved" };

export function MockHistory({ mocks }: { mocks: PastMock[] }) {
  if (mocks.length === 0) {
    return (
      <p className="text-muted-foreground">
        No mock interviews yet. <Link href="/mock" className="link">Run one</Link>.
      </p>
    );
  }
  return (
    <ul className="panel divide-y">
      {mocks.map((mock) => (
        <li key={mock.id} className="p-4">
          <p className="font-semibold">
            {formatDay(mock.day, { month: "short", day: "numeric", year: "numeric" })}, {plural(mock.minutes, "minute")}
          </p>
          <ul className="mt-1 space-y-1 text-sm">
            {mock.results.map((r) => (
              <li key={r.slug} className="flex flex-wrap justify-between gap-x-4">
                <span>{r.title}</span>
                <span className="text-muted-foreground">
                  {OUTCOME[r.outcome]} in {r.minutes} min
                </span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
