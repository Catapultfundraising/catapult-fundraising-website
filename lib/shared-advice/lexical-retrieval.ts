// Pure ranking logic. The corpus is loaded separately by a server-only owner;
// importing this file never imports website content into a browser bundle.
export type WebsiteChunk = { id: string; url: string; title: string; text: string };
const STOP = new Set("a an and are as at be but by can could do does for from has have how i if in is it its may my of on or our should so that the their there these this to we what when where which who why will with would you your fundraising fundraisers nonprofit nonprofits catapult".split(" "));
const stem = (s: string) => s.replace(/(ings|ing|ies|es|s)$/, "");
const tokens = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map(stem);
const RELATED = [
  ["planned", "legacy", "bequest", "estate", "deferred"],
  ["phone", "telephone", "calling", "call"],
  ["chair", "chairperson", "leadership"],
  ["recurring", "monthly", "sustainer"],
  ["retention", "renewal", "renew", "retain"],
  ["annuity", "cga"],
].map((group) => group.map(stem));

export function createWebsiteRetriever(chunks: readonly WebsiteChunk[]) {
  const index = chunks.map((chunk) => {
    const title = new Set(tokens(chunk.title)), body = new Map<string, number>();
    for (const w of tokens(chunk.text)) body.set(w, (body.get(w) ?? 0) + 1);
    return { chunk, title, body };
  });
  const frequencies = new Map<string, number>();
  for (const doc of index) for (const w of new Set([...Array.from(doc.title), ...Array.from(doc.body.keys())])) frequencies.set(w, (frequencies.get(w) ?? 0) + 1);
  return (question: string, limit = 8): WebsiteChunk[] => {
    const original = new Set(tokens(question));
    if (!original.size) return [];
    const query = new Map(Array.from(original, (w) => [w, 1]));
    for (const group of RELATED) if (group.some((w) => original.has(w))) for (const w of group) if (!query.has(w)) query.set(w, 0.35);
    const ranked = index.map((doc) => {
      let score = 0, direct = 0, titleHits = 0;
      for (const [word, weight] of Array.from(query)) {
        const tf = doc.body.get(word) ?? 0, head = doc.title.has(word);
        if (!tf && !head) continue;
        if (original.has(word)) { direct++; if (head) titleHits++; }
        const idf = Math.log(1 + (chunks.length + 1) / ((frequencies.get(word) ?? 0) + 1));
        score += weight * idf * ((head ? 3.5 : 0) + tf / (tf + 2));
      }
      // Prefer the page actually answering the question over a passing mention.
      if (original.size > 1) score *= 1 + titleHits / original.size;
      return { chunk: doc.chunk, score: direct ? score : 0 };
    }).filter((d) => d.score > 0).sort((a, b) => b.score - a.score || a.chunk.id.localeCompare(b.chunk.id));
    const perPage = new Map<string, number>(), selected: WebsiteChunk[] = [];
    const cap = Math.min(12, Math.max(0, Math.floor(limit)));
    for (const { chunk } of ranked) {
      if (selected.length >= cap) break;
      if ((perPage.get(chunk.url) ?? 0) >= 2) continue;
      selected.push(chunk); perPage.set(chunk.url, (perPage.get(chunk.url) ?? 0) + 1);
    }
    return selected;
  };
}
