// A separately reviewed Preview installation is required. Source ships with no authority.
export type AccountMailApproval = {
  v: 1; purpose: "launch-account-mail"; environment: "preview"; websiteRelease: string; backendRelease: string;
  origin: string; issuedAt: number; expiresAt: number; recipients: string[];
};
type Runtime = { environment?: string; branch?: string; release?: string };
export function parseAccountMailApproval(raw: string | undefined, side: "website" | "backend", runtime: Runtime, now = Date.now()): AccountMailApproval | null {
  try {
    if (typeof raw !== "string" || raw.length > 8192) return null;
    const a = JSON.parse(raw) as AccountMailApproval;
    if (!a || Object.keys(a).sort().join("|") !== "backendRelease|environment|expiresAt|issuedAt|origin|purpose|recipients|v|websiteRelease" ||
      a.v !== 1 || a.purpose !== "launch-account-mail" || a.environment !== "preview" ||
      typeof a.websiteRelease !== "string" || !/^[a-f0-9]{40}$/.test(a.websiteRelease) ||
      typeof a.backendRelease !== "string" || !/^[a-f0-9]{40}$/.test(a.backendRelease) ||
      !Number.isSafeInteger(a.issuedAt) || !Number.isSafeInteger(a.expiresAt) || a.issuedAt <= 0 ||
      a.expiresAt <= a.issuedAt || a.expiresAt - a.issuedAt > 86400_000 || !Number.isSafeInteger(now) || now < a.issuedAt || now >= a.expiresAt ||
      typeof a.origin !== "string") return null;
    const u = new URL(a.origin);
    if (u.protocol !== "https:" || u.origin !== a.origin || u.username || u.password || !u.hostname.endsWith(".vercel.app")) return null;
    if (!Array.isArray(a.recipients) || !a.recipients.length || a.recipients.length > 20 ||
      new Set(a.recipients).size !== a.recipients.length || !a.recipients.every(e => typeof e === "string" && e === e.trim().toLowerCase() && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))) return null;
    if (runtime.environment !== "preview" || runtime.branch !== (side === "website" ? "campaign-platform-slice" : "feat/campaign-platform-store") ||
      runtime.release !== (side === "website" ? a.websiteRelease : a.backendRelease)) return null;
    return a;
  } catch { return null; }
}
export function reviewedAccountMailApproval(side: "website" | "backend"): AccountMailApproval | null {
  return parseAccountMailApproval(process.env.CP_ACCOUNT_MAIL_APPROVAL, side, {
    environment: process.env.VERCEL_ENV, branch: process.env.VERCEL_GIT_COMMIT_REF, release: process.env.VERCEL_GIT_COMMIT_SHA,
  });
}
