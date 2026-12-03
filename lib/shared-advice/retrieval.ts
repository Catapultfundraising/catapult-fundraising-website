import { createWebsiteRetriever, type WebsiteChunk } from "./lexical-retrieval";

/** Narrow advice-intent anchors; public website ranking remains unchanged.
 * Category/title are reviewed data, not authorization. No new content is added.
 */
export function createAdviceRetriever(chunks: readonly WebsiteChunk[]) {
  const broad = createWebsiteRetriever(chunks);
  return (question: string, limit = 4): WebsiteChunk[] => {
    limit = Math.min(4, Math.max(0, Math.floor(limit)));
    const q = question.toLowerCase();
    let eligible: readonly WebsiteChunk[] | null = null, query = question;
    if (/\bafter\b.{0,40}\b(?:gift|donat(?:ion|es?|ed))\b/.test(q) &&
        !/\b(?:ask|asking|declin|refus|no\b)/.test(q) ||
        /\b(?:post[- ]gift|gift (?:is |was |has been )?received|donor has (?:given|donated))\b/.test(q)) {
      // "After a gift" is stewardship, not "after making an ask".
      eligible = chunks.filter(c => /(?:post[- ]gift|thank|acknowledg|stewardship)/i.test(c.title) &&
        /(?:post[- ]gift|thank|acknowledg|receipt|received|gratitude)/i.test(c.title + " " + c.text));
      query = "post gift donor thank acknowledgement stewardship communication";
    } else if (/\bboards?\b/.test(q) && /\b(?:train|training|orient|orientation|educat|education|fundrais\w*)\b/.test(q)) {
      eligible = chunks.filter(c => /\bboards?\b/i.test(c.title));
      query = "board development fundraising roles training";
    } else if (/\bannual[- ](?:giving|fund)\b/.test(q)) {
      eligible = chunks.filter(c => /annual[- ](?:giving|fund)/i.test(c.title));
      query = question + " annual giving annual fund outreach segmentation";
    }
    // No relevant approved evidence is preferable to unrelated shared advice;
    // the caller may still offer explicitly general fundraising best practice.
    return eligible === null ? broad(question, limit) : createWebsiteRetriever(eligible)(query, limit);
  };
}
