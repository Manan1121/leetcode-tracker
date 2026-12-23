import type { Metadata } from "next";
import { ReviewSession } from "@/components/review/review-session";
import { EXTRA_MINUTES, parseExtra } from "@/lib/core/plan";
import { getSession } from "@/server/review-session";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Review" };

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ slug?: string; pattern?: string; kind?: string; all?: string; extra?: string }> }) {
  const user = await requireUser();
  const { slug, pattern, kind, all, extra } = await searchParams;
  const cards = await getSession(user, { slug, pattern, kind: kind === "resolve" ? "resolve" : "recall", extraMinutes: all === "1" ? 600 : parseExtra(extra) * EXTRA_MINUTES });
  return <ReviewSession initialCards={cards} exitTo={pattern ? `/patterns/${encodeURIComponent(pattern)}` : slug && !kind ? `/library/${slug}` : "/today"} />;
}
