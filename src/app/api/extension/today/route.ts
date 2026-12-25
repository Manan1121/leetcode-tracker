import { route } from "@/server/api";
import { extensionUser } from "@/server/extension";
import { getToday } from "@/server/today";

export const GET = route(
  null,
  async ({ user }) => {
    const { items, daysLeft, toRate } = await getToday(user);
    return {
      daysLeft,
      toRate: toRate.length,
      minutes: items.reduce((sum, i) => sum + i.minutes, 0),
      // No pattern: naming it would give the problem away.
      items: items.map(({ kind, slug, title, minutes }) => ({ kind, slug, title, minutes })),
    };
  },
  extensionUser
);
