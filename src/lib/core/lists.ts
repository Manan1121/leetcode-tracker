export type Entry = { slug: string } | { number: number };

/**
 * Reads problems out of whatever was pasted: links, addresses, numbers, or
 * titles, one per line or separated by commas. "Pow(x, n)" stays whole.
 */
export function parseEntries(text: string): Entry[] {
  const found = new Map<string, Entry>();
  const add = (entry: Entry) => found.set("slug" in entry ? entry.slug : `#${entry.number}`, entry);
  for (const raw of text.split(/[\n;]+|,(?![^(\n]*\))/)) {
    const line = raw.trim();
    const link = /leetcode\.(?:com|cn)\/(?:contest\/[^/\s]+\/)?problems\/([a-z0-9-]+)/i.exec(line);
    // "1. Two Sum", "#1 Two Sum", "1". Not "01 Matrix", which is a title.
    const number = /^[-*•\s]*(?:#(\d{1,5})\b|(\d{1,5})(?:[.):\t]|$))/.exec(line);
    if (link) add({ slug: link[1].toLowerCase() });
    else if (number) add({ number: Number(number[1] ?? number[2]) });
    else {
      const slug = line
        .toLowerCase()
        .replace(/^[-*•]\s*/, "")
        .replace(/['’()]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      if (slug) add({ slug });
    }
  }
  return [...found.values()];
}
