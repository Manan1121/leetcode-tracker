import type { Problem } from "@prisma/client";
import { catalogBySlug } from "@/lib/core/patterns";
import { ApiError } from "./api";
import { prisma } from "./db";

/** LeetCode's public GraphQL endpoint. Unofficial: every caller must handle it being unavailable. */
async function query<T>(body: string, variables: Record<string, unknown>, revalidate?: number): Promise<T> {
  let response: Response;
  try {
    response = await fetch("https://leetcode.com/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json", Referer: "https://leetcode.com" },
      body: JSON.stringify({ query: body, variables }),
      signal: AbortSignal.timeout(10_000),
      ...(revalidate ? { next: { revalidate } } : { cache: "no-store" as const }),
    });
  } catch {
    throw new ApiError(502, "Couldn't reach LeetCode. Try again in a minute.");
  }
  if (!response.ok) throw new ApiError(502, `LeetCode isn't answering right now (${response.status}). Try again in a minute.`);
  const json = (await response.json().catch(() => null)) as { data?: T } | null;
  if (!json?.data) throw new ApiError(502, "LeetCode sent an unexpected answer. Try again later.");
  return json.data;
}

const LEVEL: Record<string, number> = { Easy: 1, Medium: 2, Hard: 3 };

interface RawQuestion {
  questionFrontendId: string;
  title: string;
  titleSlug: string;
  difficulty: string;
  isPaidOnly: boolean;
  topicTags: { name: string }[];
}
const QUESTION = "questionFrontendId title titleSlug difficulty isPaidOnly topicTags { name }";

export interface SearchResult {
  id: number;
  title: string;
  slug: string;
  difficulty: number;
  paidOnly: boolean;
}

export async function searchProblems(text: string): Promise<SearchResult[]> {
  const data = await query<{ list: { questions: RawQuestion[] } | null }>(
    `query($q: String) { list: questionList(categorySlug: "", limit: 30, skip: 0, filters: { searchKeywords: $q }) { questions: data { ${QUESTION} } } }`,
    { q: text },
    3600
  );
  const results = (data.list?.questions ?? []).map((q) => ({
    id: Number(q.questionFrontendId),
    title: q.title,
    slug: q.titleSlug,
    difficulty: LEVEL[q.difficulty] ?? 2,
    paidOnly: q.isPaidOnly,
  }));
  // Exact number first, then titles that start with the text, then LeetCode's order.
  const lower = text.toLowerCase();
  const rank = (r: SearchResult) => (String(r.id) === text ? 0 : r.title.toLowerCase().startsWith(lower) ? 1 : 2);
  return results.sort((a, b) => rank(a) - rank(b)).slice(0, 12);
}

export interface AcceptedSolve {
  id: string;
  titleSlug: string;
  solvedAt: Date;
  lang: string;
}

export async function recentAccepted(username: string): Promise<AcceptedSolve[]> {
  const data = await query<{
    matchedUser: { username: string } | null;
    recent: { id: string; titleSlug: string; timestamp: string; lang: string }[] | null;
  }>(
    `query($u: String!) { matchedUser(username: $u) { username } recent: recentAcSubmissionList(username: $u, limit: 20) { id titleSlug timestamp lang } }`,
    { u: username }
  );
  if (!data.matchedUser) throw new ApiError(404, `LeetCode has no public profile named "${username}".`);
  return (data.recent ?? []).map((s) => ({
    id: s.id,
    titleSlug: s.titleSlug,
    solvedAt: new Date(Number(s.timestamp) * 1000),
    lang: s.lang,
  }));
}

/** How many problems to ask LeetCode about in one request. */
const BATCH = 25;

/**
 * Find or create Problem rows for these slugs, using the built-in catalogue before asking LeetCode.
 * With `onFailure`, slugs LeetCode couldn't be asked about are passed there instead of throwing.
 */
export async function ensureProblems(slugs: string[], onFailure?: (slugs: string[]) => void): Promise<Map<string, Problem>> {
  const wanted = [...new Set(slugs)];
  const found = new Map(
    (await prisma.problem.findMany({ where: { titleSlug: { in: wanted } } })).map((p) => [p.titleSlug, p])
  );
  // Rows from before topics were stored are refreshed too.
  const missing = wanted.filter((slug) => !found.get(slug)?.topics.length);

  const details: { id: number; title: string; titleSlug: string; difficulty: number; topics: string[]; paidOnly: boolean }[] = [];
  const unknown: string[] = [];
  for (const slug of missing) {
    const c = catalogBySlug(slug);
    if (c) details.push({ id: c.id, title: c.title, titleSlug: slug, difficulty: c.difficulty, topics: c.topics, paidOnly: c.paidOnly });
    else if (/^[a-z0-9-]+$/.test(slug)) unknown.push(slug);
  }
  for (let from = 0; from < unknown.length; from += BATCH) {
    const batch = unknown.slice(from, from + BATCH);
    const data = await query<Record<string, RawQuestion | null>>(
      `{ ${batch.map((slug, i) => `q${i}: question(titleSlug: "${slug}") { ${QUESTION} }`).join(" ")} }`,
      {},
      86_400
    ).catch((error) => {
      if (!onFailure) throw error;
      onFailure(batch);
      return {} as Record<string, RawQuestion | null>;
    });
    for (const q of Object.values(data)) {
      const id = Number(q?.questionFrontendId);
      if (!q || !Number.isInteger(id)) continue;
      details.push({ id, title: q.title, titleSlug: q.titleSlug, difficulty: LEVEL[q.difficulty] ?? 2, topics: q.topicTags.map((t) => t.name), paidOnly: q.isPaidOnly });
    }
  }
  for (const { id, ...rest } of details) {
    found.set(rest.titleSlug, await prisma.problem.upsert({ where: { id }, update: rest, create: { id, ...rest } }));
  }
  return found;
}
