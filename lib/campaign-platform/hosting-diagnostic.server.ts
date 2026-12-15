import "server-only";
/** Closed source contract only: no route, secret/config reader, installed driver or automatic execution.
 * Existing runtime operator integration and any invocation require separate A-discovery review.
 */
export type HostingDiagnosticApproval = {
  kind: "hosting-identity-preview-v1"; backendRelease: string; issuedAt: number; expiresAt: number;
  sharedConfiguration: boolean; allowConnect: boolean;
};
type Runtime = { environment?: string; branch?: string; release?: string };
export type HostingIdentityPool = {
  config: { server?: string; database?: string; user?: string; connectionTimeout?: number; requestTimeout?: number; pool?: { max: number; min: number } };
  connect(): Promise<unknown>; query(text: string): Promise<{ recordset: Record<string, unknown>[] }>; close(): Promise<unknown>;
};
const identitySql = `SELECT CAST(SERVERPROPERTY('ServerName') AS nvarchar(256)) AS serverName,
 DB_NAME() AS databaseName, CURRENT_USER AS principalName,
 OBJECT_ID('engage.cp_accounts','U') AS accountsObject, OBJECT_ID('engage.cp_campaigns','U') AS campaignsObject,
 HAS_PERMS_BY_NAME('engage.cp_accounts','OBJECT','SELECT') AS accountRead,
 HAS_PERMS_BY_NAME('engage.cp_campaigns','OBJECT','SELECT') AS campaignRead,
 HAS_PERMS_BY_NAME('engage.cp_campaigns','OBJECT','INSERT') AS campaignInsert,
 HAS_PERMS_BY_NAME('engage.cp_campaigns','OBJECT','UPDATE') AS campaignUpdate`;
const safeName = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 256 && !/[\u0000-\u001f\u007f]/.test(v);
/** Does not read process.env. A-source may invoke with FICTIONAL injected configuration/driver only. */
export async function hostingIdentityDiagnostic(options: {
  approval?: HostingDiagnosticApproval | null; runtime?: () => Runtime; now?: () => number;
  connection?: () => string | undefined; poolFactory?: (connection: string) => HostingIdentityPool;
} = {}) {
  const a = options.approval, now = options.now ?? (() => Date.now());
  const gate = () => {
    const rt = options.runtime?.(), t = now();
    return !!a && Object.keys(a).sort().join("|") === "allowConnect|backendRelease|expiresAt|issuedAt|kind|sharedConfiguration" &&
      a.kind === "hosting-identity-preview-v1" && /^[0-9a-f]{40}$/.test(a.backendRelease) &&
      Number.isSafeInteger(a.issuedAt) && Number.isSafeInteger(a.expiresAt) && a.issuedAt > 0 &&
      a.expiresAt > a.issuedAt && a.expiresAt - a.issuedAt <= 10 * 60000 && Number.isSafeInteger(t) && t >= a.issuedAt && t < a.expiresAt &&
      typeof a.sharedConfiguration === "boolean" && typeof a.allowConnect === "boolean" &&
      rt?.environment === "preview" && rt.branch === "feat/campaign-platform-store" && rt.release === a.backendRelease;
  };
  if (!gate() || !options.connection || !options.poolFactory) return { status: "disabled" as const };
  let pool: HostingIdentityPool | null = null, stage = "configuration";
  try {
    const connection = options.connection();
    if (!connection || !gate()) return { status: "disabled" as const };
    pool = options.poolFactory(connection);
    const c = pool.config;
    if (![c.server, c.database, c.user].every(safeName)) return { status: "refused" as const, stage: "configured-identity" };
    const configured = { server: c.server!, database: c.database!, principal: c.user! };
    if (a!.sharedConfiguration || !a!.allowConnect) return { status: "parse-only" as const, sharedConfiguration: a!.sharedConfiguration, configured };
    // No installed approval currently authorizes this branch. No bootstrap or retry.
    c.connectionTimeout = 15000; c.requestTimeout = 15000; c.pool = { max: 1, min: 0 };
    stage = "connect"; if (!gate()) return { status: "disabled" as const }; await pool.connect();
    stage = "identity"; if (!gate()) return { status: "disabled" as const };
    const { recordset } = await pool.query(identitySql), r = recordset[0];
    if (!gate() || recordset.length !== 1 || !r || ![r.serverName, r.databaseName, r.principalName].every(safeName) ||
      !["accountsObject", "campaignsObject"].every(k => r[k] === null || Number.isSafeInteger(r[k])) ||
      !["accountRead", "campaignRead", "campaignInsert", "campaignUpdate"].every(k => [null, 0, 1].includes(r[k] as number | null)))
      return { status: "refused" as const, stage: "observed-identity" };
    return { status: "identity-only" as const, configured, observed: { server: r.serverName, database: r.databaseName, principal: r.principalName },
      objects: { accounts: Number(r.accountsObject) > 0, campaigns: Number(r.campaignsObject) > 0 },
      permissions: { accountRead: r.accountRead, campaignRead: r.campaignRead, campaignInsert: r.campaignInsert, campaignUpdate: r.campaignUpdate } };
  } catch { return { status: "refused" as const, stage }; }
  finally { if (pool) { try { await pool.close(); } catch { return { status: "refused" as const, stage: "cleanup" }; } } }
}
