import "server-only";
// The complete cleaned public corpus stays on the server. Never import this
// loader from a client component or re-export its JSON through an API response.
import DATA from "./website-knowledge.json";
import { createWebsiteRetriever, type WebsiteChunk } from "./website-retrieval";

function corpus(raw: unknown): WebsiteChunk[] {
  if (!Array.isArray(raw) || !raw.length) throw new Error("Website knowledge is unavailable");
  const ids = new Set<string>();
  return raw.map((c) => {
    if (!c || typeof c.id !== "string" || !c.id || c.id.length > 64 || ids.has(c.id) ||
      typeof c.title !== "string" || c.title.length > 500 || typeof c.text !== "string" || !c.text.trim() ||
      typeof c.url !== "string" || c.url.length > 512) throw new Error("Invalid website knowledge");
    const u = new URL(c.url);
    if (u.protocol !== "https:" || !["catapultfr.com", "www.catapultfr.com"].includes(u.hostname) || u.username || u.password) throw new Error("Invalid website knowledge origin");
    ids.add(c.id);
    return { id: c.id, url: c.url, title: c.title, text: c.text };
  });
}
export const retrieveWebsite = createWebsiteRetriever(corpus(DATA));
