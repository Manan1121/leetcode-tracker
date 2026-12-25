import type { Metadata } from "next";
import { SpotDrill } from "@/components/patterns/spot-drill";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Spot the pattern" };

export default async function SpotPage() {
  const user = await requireUser();
  return <SpotDrill userId={user.id} />;
}
