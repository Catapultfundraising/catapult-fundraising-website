/** Reviewed Launch offer snapshot, not a price API or entitlement authority.
 * Source: Commercial decisions 2026-11-29.json, corrected December 2, 2026.
 * Re-review this version before a future server-owned checkout uses any prices.
 */
export const LAUNCH_OFFER = Object.freeze({
  version: "2026-12-02",
  setup: 4999,
  monthly: Object.freeze({ standard: 1299, hosted: 1499 }),
  training: Object.freeze({ none: 0, remote: 1299, inPerson: 3000 }),
  screening: Object.freeze({ campaignAllowance: 2000, additionalProspect: 0.4 }),
  surveyQuoteRecipient: "info@catapultfr.com",
});

export type LaunchSelection = {
  plan: "standard" | "hosted";
  training: "none" | "remote" | "inPerson";
};
export const DEFAULT_LAUNCH_SELECTION: Readonly<LaunchSelection> = Object.freeze({ plan: "standard", training: "none" });
export const LAUNCH_SELECTION_KEY = "catapult-launch:sales-draft:v1";

/** Exact, bounded draft parsing. Unknown fields (including payment/paid flags) fail closed. */
export function parseLaunchSelection(raw: string | null): LaunchSelection | null {
  if (!raw || raw.length > 256) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const v = value as Record<string, unknown>;
    if (Object.keys(v).sort().join(",") !== "plan,training,version" || v.version !== LAUNCH_OFFER.version) return null;
    if (v.plan !== "standard" && v.plan !== "hosted") return null;
    if (v.training !== "none" && v.training !== "remote" && v.training !== "inPerson") return null;
    return { plan: v.plan, training: v.training };
  } catch { return null; }
}

export function serializeLaunchSelection(selection: LaunchSelection): string {
  const raw = JSON.stringify({ version: LAUNCH_OFFER.version, plan: selection.plan, training: selection.training });
  if (!parseLaunchSelection(raw)) throw new Error("Invalid Launch selection");
  return raw;
}

export function reviewLaunchSelection(selection: LaunchSelection) {
  // Validate even when called by untyped browser code. No arbitrary amount/quantity input.
  serializeLaunchSelection(selection);
  return {
    setup: LAUNCH_OFFER.setup,
    training: LAUNCH_OFFER.training[selection.training],
    oneTimeSubtotal: LAUNCH_OFFER.setup + LAUNCH_OFFER.training[selection.training],
    monthly: LAUNCH_OFFER.monthly[selection.plan],
    travelAdditional: selection.training === "inPerson",
  };
}

export type LaunchEntryContext = {
  auth: "loading" | "signedOut" | "signedIn";
  /** Genuine persisted campaign/setup recovery only, never an automatic sample/demo fallback. */
  hasSavedCampaign: boolean;
  hasInvitation: boolean;
  previewStarted: boolean;
};
/** The host must settle authentication and invitation intake before showing sales. */
export function shouldShowLaunchSales(context: LaunchEntryContext): boolean {
  return context.auth === "signedOut" && context.hasSavedCampaign === false &&
    context.hasInvitation === false && context.previewStarted === false;
}

export const launchDollars = (amount: number) => amount.toLocaleString("en-US", {
  style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2,
});
