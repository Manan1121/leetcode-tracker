import type { Metadata } from "next";
import { LibraryView } from "@/components/library/library-view";
import { getLibrary } from "@/server/library";
import { getLists } from "@/server/lists";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Library" };

export default async function LibraryPage() {
  const user = await requireUser();
  const [{ today, rows }, lists] = await Promise.all([getLibrary(user), getLists(user.id)]);
  return <LibraryView today={today} rows={rows} lists={lists} />;
}
