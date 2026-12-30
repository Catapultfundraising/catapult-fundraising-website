// CampaignStore backed by Catapult Engage (static IPs reach Azure SQL). Same pattern as the dashboards' read feed.
// Auth: Bearer PORTAL_WRITE_SECRET, already configured on both projects. Engage stores in its own cp_* tables.
import { AccessError } from "./access-model";
import type { AccessCommand } from "./access-command";
import type { CampaignStore, Session } from "./store";
import type { TenantRecord } from "./tenant";
import type { ScreeningCommand } from "./screening-model";
import type { ServicesCommand } from "./services-model";

function url() {
  const u = process.env.ENGAGE_CAMPAIGN_URL || (process.env.ENGAGE_PORTAL_URL ? process.env.ENGAGE_PORTAL_URL.replace(/\/api\/portal-v2\/?$/, "/api/campaign-platform") : "https://engage.catapultfr.com/api/campaign-platform");
  return u;
}
async function call<T>(body: Record<string, unknown>): Promise<T> {
  const secret = process.env.PORTAL_WRITE_SECRET; if (!secret) throw new Error("PORTAL_WRITE_SECRET not set");
  const r = await fetch(url(), { method: "POST", cache: "no-store", ...(body.screeningRelease?{redirect:"manual" as const,signal:AbortSignal.timeout(15000)}:{}), headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new AccessError(r.status===403?"denied":r.status===409?"conflict":r.status===410?"expired":r.status===400?"invalid":r.status===404?"not-found":"unavailable", typeof j.error === "string" ? j.error : "Campaign service unavailable");
  return j as T;
}
export class EngageStore implements CampaignStore {
  async account(command: import("./account-lifecycle").AccountCommand) { return call({action:"accountLifecycle",command}); }
  /** Optional server-only runtime release fence. Ordinary store callers remain unchanged. */
  constructor(private screeningRelease?:string){}
  async createAccount(email: string, password: string, tenantId: string) { await call({ action: "createAccount", email, password, tenantId }); }
  async verify(email: string, password: string): Promise<Session | null> { return (await call<{ session: Session | null }>({ action: "verify", email, password })).session; }
  async access(s:Session,command:AccessCommand){return call({action:"campaignAccess",actor:{email:s.email,tenantId:s.tenantId},command});}
  async screening(s:Session,command:ScreeningCommand){return call({action:"campaignScreening",actor:{email:s.email,tenantId:s.tenantId},command,...(this.screeningRelease?{screeningRelease:this.screeningRelease}:{})});}
  async services(s:Session,command:ServicesCommand){return call({action:"campaignServices",actor:{email:s.email,tenantId:s.tenantId},command});}
  async saveCampaign(s:Session,c:TenantRecord){const {access,...body}=c;await this.access(s,{op:"save",ref:{tenantId:access?.tenantId??s.tenantId,id:c.id},name:c.name,body:JSON.stringify(body)});}
  async listCampaigns(s:Session){const out=await this.access(s,{op:"list"}) as {campaigns:{body:string;tenantId:string;role:"administrator"|"staff"|"viewer";subscription?:NonNullable<TenantRecord["access"]>["subscription"]}[]};return out.campaigns.map(c=>({...JSON.parse(c.body),access:{tenantId:c.tenantId,role:c.role,owner:c.tenantId===s.tenantId,subscription:c.subscription}} as TenantRecord));}
  async getCampaign(s:Session,id:string,ownerTenant=s.tenantId){const c=await this.access(s,{op:"read",ref:{tenantId:ownerTenant,id}}) as {body:string;role:"administrator"|"staff"|"viewer";subscription?:NonNullable<TenantRecord["access"]>["subscription"]};return {...JSON.parse(c.body),access:{tenantId:ownerTenant,role:c.role,owner:ownerTenant===s.tenantId,subscription:c.subscription}} as TenantRecord;}
}
