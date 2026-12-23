// Regenerates src/data/catalog.json from the pattern lists, using LeetCode's own metadata.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const patterns = JSON.parse(readFileSync(new URL('patterns.json', here)));
const core = new Set(readFileSync(new URL('blind75.txt', here), 'utf8').trim().split(/\s+/));
const all = Object.entries(patterns).flatMap(([pattern, slugs]) => slugs.map((slug) => ({ slug, pattern })));
const chunks = Array.from({ length: Math.ceil(all.length / 25) }, (_, i) => all.slice(i * 25, i * 25 + 25));
const level = { Easy: 1, Medium: 2, Hard: 3 };
const out = (await Promise.all(chunks.map(async (chunk) => {
  const query = `{${chunk.map((p, i) => `q${i}: question(titleSlug: "${p.slug}") { questionFrontendId title difficulty isPaidOnly topicTags { name } }`).join('\n')}}`;
  const res = await fetch('https://leetcode.com/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) });
  const { data } = await res.json();
  return chunk.map((p, i) => {
    const q = data[`q${i}`];
    if (!q) throw new Error(`Unknown problem: ${p.slug}`);
    return { id: Number(q.questionFrontendId), title: q.title, slug: p.slug, difficulty: level[q.difficulty], pattern: p.pattern, core: core.has(p.slug), paidOnly: q.isPaidOnly, topics: q.topicTags.map((t) => t.name) };
  });
}))).flat();
const missing = [...core].filter((s) => !all.some((p) => p.slug === s));
if (missing.length) throw new Error(`Core problems without a pattern: ${missing}`);
writeFileSync(new URL('../src/data/catalog.json', here), `[\n${out.map((p) => '  ' + JSON.stringify(p)).join(',\n')}\n]\n`);
console.log(out.length, 'problems,', out.filter((p) => p.core).length, 'core,', out.filter((p) => p.paidOnly).length, 'premium');
