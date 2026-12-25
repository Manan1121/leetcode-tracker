import { settingsSchema } from "@/lib/validations/practice";
import { route } from "@/server/api";
import { prisma } from "@/server/db";
import { recentAccepted } from "@/server/leetcode";
import { recomputeAll } from "@/server/memory";

export const PATCH = route(settingsSchema, async ({ user, input }) => {
  const newProfile = input.leetcodeUsername !== undefined && input.leetcodeUsername !== user.leetcodeUsername;
  // Fails with a clear message if the profile doesn't exist.
  if (newProfile && input.leetcodeUsername) await recentAccepted(input.leetcodeUsername);

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { ...input, ...(newProfile ? { lastSyncedAt: null } : {}) },
  });
  if (updated.desiredRetention !== user.desiredRetention || updated.timezone !== user.timezone) await recomputeAll(updated);
});
