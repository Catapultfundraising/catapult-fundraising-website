// Suppression, not consent: a missing restriction never establishes permission to contact.
export type ContactChannel = "call" | "email" | "mail";
export type ContactRestrictions = { blocked: ContactChannel[]; review: boolean };
const all: ContactChannel[] = ["call", "email", "mail"];
/** Imported free text is intentionally narrow. Unknown or malformed instructions
 * hold every channel for staff review rather than guessing permission. */
export function contactRestrictions(preference: unknown, excluded?: unknown, deceased?: unknown): ContactRestrictions {
  const hold = (review = false): ContactRestrictions => ({ blocked: [...all], review });
  if (excluded || /^(?:yes|y|true|1|deceased)$/i.test(String(deceased ?? "").trim())) return hold();
  if (preference === undefined || preference === null || preference === "") return { blocked: [], review: false };
  if (typeof preference !== "string" || preference.length > 1000) return hold(true);
  const text = preference.normalize("NFKC").toLowerCase().trim();
  if (!text) return { blocked: [], review: false };
  const parts = text.split(/[,;/|&\n]+|\band\b/).map(p => p.trim()).filter(Boolean);
  if (!parts.length) return hold(true);
  const blocked = new Set<ContactChannel>();
  for (const part of parts) {
    if (/^(?:do not|no)\s+(?:contact|solicit)(?:ation)?$/.test(part) || /^(?:dnc|dns|opted out|opt out|unsubscribe[ d]?)$/.test(part)) return hold();
    const m = /^(?:do not|no)\s+(call(?:s|ing)?|phone|e[- ]?mail|mail|postal mail|text|sms)$/.exec(part);
    if (!m) return hold(true);
    // No text/SMS dispatcher exists. A text-only instruction is held for review.
    if (/^(?:text|sms)$/.test(m[1])) return hold(true);
    blocked.add(/^(?:call|phone)/.test(m[1]) ? "call" : /^e/.test(m[1]) ? "email" : "mail");
  }
  return { blocked: all.filter(c => blocked.has(c)), review: false };
}
export function requireContactChannel(preference: unknown, channel: ContactChannel, excluded?: unknown, deceased?: unknown) {
  if (!all.includes(channel) || contactRestrictions(preference, excluded, deceased).blocked.includes(channel))
    throw new Error("Contact is blocked by this person's saved preferences. Review the record before outreach.");
}
