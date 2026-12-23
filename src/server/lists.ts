import type { Problem } from "@prisma/client";
import { parseEntries } from "@/lib/core/lists";
import { CATALOG, patternOf, type NewProblem } from "@/lib/core/patterns";
import { ApiError } from "./api";
import { prisma } from "./db";
import { ensureProblems, searchProblems } from "./leetcode";

const MAX_LISTS = 20;
const MAX_PROBLEMS = 200;
/** Each unknown number needs its own request to LeetCode. */
const MAX_LOOKUPS = 25;

const toNew = (p: Problem): NewProblem => ({
  id: p.id,
  title: p.title,
  slug: p.titleSlug,
  difficulty: p.difficulty as NewProblem["difficulty"],
  paidOnly: p.paidOnly,
  pattern: patternOf(p.titleSlug, p.topics),
});

/** Turns pasted text into problems that exist, and says what it couldn't match or couldn't check. */
async function resolve(text: string): Promise<{ slugs: string[]; unknown: string[]; unchecked: string[] }> {
  const entries = parseEntries(text);
  if (entries.length === 0) throw new ApiError(400, "Paste at least one problem.");
  if (entries.length > MAX_PROBLEMS) throw new ApiError(400, `A list can hold up to ${MAX_PROBLEMS} problems.`);

  const numbers = entries.flatMap((e) => ("number" in e ? [e.number] : []));
  const byNumber = new Map<number, string>(CATALOG.map((p) => [p.id, p.slug]));
  for (const p of await prisma.problem.findMany({ where: { id: { in: numbers } } })) byNumber.set(p.id, p.titleSlug);
  const lookups = numbers.filter((n) => !byNumber.has(n));
  if (lookups.length > MAX_LOOKUPS) throw new ApiError(400, `Use links for some of these. Only ${MAX_LOOKUPS} less common numbers can be looked up at once.`);
  // LeetCode being down shouldn't lose the problems we already know.
  const unchecked = new Set<string | number>();
  for (let i = 0; i < lookups.length; i += 5) {
    await Promise.all(
      lookups.slice(i, i + 5).map(async (n) => {
        try {
          const match = (await searchProblems(String(n))).find((r) => r.id === n);
          if (match) byNumber.set(n, match.slug);
        } catch {
          unchecked.add(n);
        }
      })
    );
  }

  const wanted = entries.map((e) => ({
    key: "slug" in e ? e.slug : e.number,
    label: "slug" in e ? e.slug.replaceAll("-", " ") : `#${e.number}`,
    slug: "slug" in e ? e.slug : byNumber.get(e.number),
  }));
  const failed = new Set<string>();
  const known = await ensureProblems(wanted.flatMap((w) => w.slug ?? []), (slugs) => slugs.forEach((s) => failed.add(s)));
  const slugs = [...new Set(wanted.flatMap((w) => (w.slug && known.has(w.slug) ? [w.slug] : [])))];
  const rest = wanted.filter((w) => !w.slug || !known.has(w.slug));
  const skipped = (w: (typeof wanted)[number]) => unchecked.has(w.key) || (!!w.slug && failed.has(w.slug));
  if (slugs.length === 0) {
    if (rest.some(skipped)) throw new ApiError(502, "Couldn't reach LeetCode to look these up. Try again in a minute.");
    throw new ApiError(400, "None of those match a LeetCode problem. Try pasting links.");
  }
  return { slugs, unknown: rest.filter((w) => !skipped(w)).map((w) => w.label), unchecked: rest.filter(skipped).map((w) => w.label) };
}

async function ownList(userId: string, id: string) {
  const list = await prisma.studyList.findFirst({ where: { id, userId } });
  if (!list) throw new ApiError(404, "That list no longer exists.");
  return list;
}

export async function createList(userId: string, input: { name: string; text: string }) {
  if ((await prisma.studyList.count({ where: { userId } })) >= MAX_LISTS) throw new ApiError(400, `You can keep up to ${MAX_LISTS} lists. Delete one first.`);
  const { slugs, unknown, unchecked } = await resolve(input.text);
  const { id } = await prisma.studyList.create({ data: { userId, name: input.name, slugs } });
  return { id, added: slugs.length, unknown, unchecked };
}

export async function updateList(userId: string, id: string, input: { name?: string; focus?: boolean; text?: string; remove?: string }) {
  await ownList(userId, id);
  // Asking LeetCode can take seconds, so it happens before the list is locked.
  const more = input.text === undefined ? { slugs: [], unknown: [], unchecked: [] } : await resolve(input.text);
  const added = await prisma.$transaction(async (tx) => {
    // Locked, so two changes at once can't overwrite each other.
    const [row] = await tx.$queryRaw<{ slugs: string[] }[]>`SELECT "slugs" FROM "StudyList" WHERE "id" = ${id} AND "userId" = ${userId} FOR UPDATE`;
    if (!row) throw new ApiError(404, "That list no longer exists.");
    const all = [...new Set([...row.slugs, ...more.slugs])];
    if (all.length > MAX_PROBLEMS) throw new ApiError(400, `A list can hold up to ${MAX_PROBLEMS} problems.`);
    // Only one list feeds the plan at a time.
    if (input.focus) await tx.studyList.updateMany({ where: { userId, NOT: { id } }, data: { focus: false } });
    await tx.studyList.update({ where: { id }, data: { name: input.name, focus: input.focus, slugs: all.filter((s) => s !== input.remove) } });
    return all.length - row.slugs.length;
  });
  return { added, unknown: more.unknown, unchecked: more.unchecked };
}

export async function deleteList(userId: string, id: string) {
  await prisma.studyList.deleteMany({ where: { id, userId } });
}

export interface StudyListData {
  id: string;
  name: string;
  focus: boolean;
  problems: NewProblem[];
}

async function withProblems(lists: { id: string; name: string; focus: boolean; slugs: string[] }[]): Promise<StudyListData[]> {
  const rows = await prisma.problem.findMany({ where: { titleSlug: { in: lists.flatMap((l) => l.slugs) } } });
  const bySlug = new Map(rows.map((p) => [p.titleSlug, toNew(p)]));
  return lists.map(({ id, name, focus, slugs }) => ({ id, name, focus, problems: slugs.flatMap((s) => bySlug.get(s) ?? []) }));
}

export const getLists = async (userId: string) => withProblems(await prisma.studyList.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }));

export async function getFocusList(userId: string): Promise<StudyListData | null> {
  const list = await prisma.studyList.findFirst({ where: { userId, focus: true } });
  return list && (await withProblems([list]))[0];
}
