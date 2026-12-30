/** Launch is US-only. Formatting never converts or changes stored numeric amounts. */
export const LAUNCH_CURRENCY = "USD";
export const LAUNCH_MONEY_FORMAT = '"$"#,##0';
export const launchMoney = (amount: number) => amount.toLocaleString("en-US", { style: "currency", currency: LAUNCH_CURRENCY, maximumFractionDigits: 0 });

/**
 * Presentation of existing editable materials: only amount-adjacent US currency labels.
 * Keep original number spelling/precision, unrelated USD text, identifiers and URLs intact.
 */
export function launchMoneyText(text: string): string {
  const amount = String.raw`[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:[ \u00a0]?(?:million|billion|thousand|[kmb])\b)?`;
  const prefix = new RegExp(String.raw`(?<![\w$,])(?:\$[ \t]*)?(?:USD\b|US\$)[ \t]*(?:\$[ \t]*)?(${amount})(?![\w,]|\.\d)`, "gi");
  const suffix = new RegExp(String.raw`(?<![\w.$,])(?:\$[ \t]*)?(${amount})[ \t]*(?:USD\b|US\$)(?!\w)`, "gi");
  return text.split(/((?:https?:\/\/|mailto:|www\.)[^\s<>"']+|[^\s<>"']+@[^\s<>"']+)/gi).map((part, index) => index % 2 ? part : part.replace(prefix, (_, n: string) => `$${n}`).replace(suffix, (_, n: string) => `$${n}`)).join("");
}

export function launchDocument<T extends { title: string; sections: { heading: string; paras: string[] }[] }>(doc: T): T {
  return { ...doc, title: launchMoneyText(doc.title), sections: doc.sections.map(s => ({ ...s, heading: launchMoneyText(s.heading), paras: s.paras.map(launchMoneyText) })) };
}
