// Tenant-isolated storage and client logins. The store is an interface: the in-memory adapter is for tests and the
// preview; a database adapter (pending Anthony's storage decision) implements the same interface.
import { randomBytes, scryptSync, timingSafeEqual, createHmac } from "node:crypto";
import { CampaignAccess, AccessError, aclId, isControlId, screeningTestBudgetRef, hostingRegistryRef, type AccessPort } from "./access-model";
import { runAccess, type AccessCommand } from "./access-command";
import type { TenantRecord } from "./tenant";
import { CampaignScreening, runScreening, screeningId, type ScreeningCommand } from "./screening-model";
import { CampaignServices, runServices, servicesId, type ServicesCommand } from "./services-model";

export type Account = { email: string; tenantId: string; salt: string; hash: string };
export type Session = { email: string; tenantId: string; credentialVersion?: number };

export interface CampaignStore {
  account(command: import("./account-lifecycle").AccountCommand): Promise<unknown>;
  createAccount(email: string, password: string, tenantId: string): Promise<void>;
  verify(email: string, password: string): Promise<Session | null>;
  /** Every campaign call takes the caller's Session; the tenant is never taken from request input. */
  saveCampaign(s: Session, c: TenantRecord): Promise<void>;
  listCampaigns(s: Session): Promise<TenantRecord[]>;
  getCampaign(s: Session, id: string, ownerTenant?: string): Promise<TenantRecord | null>;
  access(s: Session, command: AccessCommand): Promise<unknown>;
  screening(s: Session, command: ScreeningCommand): Promise<unknown>;
  services(s: Session, command: ServicesCommand): Promise<unknown>;
}

const norm = (e: string) => e.trim().toLowerCase();
const derive = (pw: string, salt: string) => scryptSync(pw, salt, 32).toString("hex");

export class MemoryStore implements CampaignStore {
  private accounts = new Map<string, Account>();
  private security = new Map<string, string>();
  async account(command: import("./account-lifecycle").AccountCommand) {
    const { AccountLifecycle } = await import("./account-lifecycle");
    return new AccountLifecycle({
      read: async email => { const a=this.accounts.get(email);return a?{...a,security:this.security.get(email)??null}:null; },
      commit: async (before,next,password) => {
        const a=this.accounts.get(before.email);
        if(!a||a.tenantId!==before.tenantId||a.hash!==before.hash||(this.security.get(before.email)??null)!==before.security)
          throw new AccessError("conflict","Account changed. Request a fresh link.");
        this.security.set(before.email,JSON.stringify(next));
        if(password)this.accounts.set(before.email,{...a,...password});
      }
    }).run(command);
  }
  private campaigns = new Map<string, Map<string, TenantRecord>>(); // tenantId -> id -> record
  async createAccount(email: string, password: string, tenantId: string) {
    const e = norm(email);
    if (this.accounts.has(e)) throw new Error("Account exists");
    if (password.length < 10) throw new Error("Password must be at least 10 characters");
    const salt = randomBytes(16).toString("hex");
    this.accounts.set(e, { email: e, tenantId, salt, hash: derive(password, salt) });
  }
  async verify(email: string, password: string) {
    const securityModule=process.env.CP_ACCOUNT_SECURITY_ENABLED==="true"?await import("./account-lifecycle"):null;
    const a = this.accounts.get(norm(email));
    const h = derive(password, a?.salt ?? "00");
    if (!a || !timingSafeEqual(Buffer.from(h), Buffer.from(a.hash))) return null;
    if(process.env.CP_ACCOUNT_SECURITY_ENABLED==="true"){
      const state=securityModule!.accountSecurity(this.security.get(a.email)??null);
      if(state.verifiedAt===null)throw new AccessError("denied","Verify your email before signing in. Use Verify account email to request a link.");
      return { email:a.email,tenantId:a.tenantId,credentialVersion:state.credentialVersion };
    }
    return { email: a.email, tenantId: a.tenantId };
  }
  private aclRows = new Map<string, string>();
  private port: AccessPort = {
    account: async (email) => { const a=this.accounts.get(email);return a?{email:a.email,tenantId:a.tenantId}:null; },
    owner: async (tenantId) => {const rows=Array.from(this.accounts.values()).filter(a=>a.tenantId===tenantId);return rows.length===1?{email:rows[0].email,tenantId}:null;},
    read: async (ref) => isControlId(ref.id) ? this.aclRows.get(`${ref.tenantId}/${ref.id}`)??null : this.campaigns.get(ref.tenantId)?.has(ref.id) ? JSON.stringify(this.campaigns.get(ref.tenantId)!.get(ref.id)) : null,
    owned: async (tenantId) => Array.from(this.campaigns.get(tenantId)?.entries()??[]).filter(([id])=>!isControlId(id)).map(([id,body])=>({id,body:JSON.stringify(body)})),
    controls: async () => Array.from(this.aclRows.entries()).filter(([key])=>/^cp-acl-/i.test(key.split("/")[1])).map(([key,body])=>({tenantId:key.split("/")[0],id:key.split("/")[1],body})),
    commit: async (c) => {
      if(c.screening&&c.expectedBody===undefined)throw new AccessError("invalid","Screening requires an atomic campaign source check.");
      if(c.services&&c.expectedBody===undefined)throw new AccessError("invalid","Services require an atomic campaign source check.");
      if(c.testBudget&&(!c.screening||c.expectedBody===undefined))throw new AccessError("invalid","Test budget requires the same atomic screening source check.");
      if(c.hosting&&(!c.services||c.expectedBody===undefined))throw new AccessError("invalid","Hosting requires an atomic campaign and services source check.");
      const actor=this.accounts.get(c.actor.email);
      if(!actor||actor.tenantId!==c.actor.tenantId)throw new AccessError("denied","Sign in again.");
      const key=`${c.ref.tenantId}/${aclId(c.ref.id)}`;
      if((this.aclRows.get(key)??null)!==c.expected)throw new AccessError("conflict","Campaign access changed. Reload before retrying.");
      const rows=this.campaigns.get(c.ref.tenantId)??new Map<string,TenantRecord>();
      if(c.creating&&rows.has(c.ref.id))throw new AccessError("conflict","Campaign already exists.");
      if(c.body===undefined&&!rows.has(c.ref.id))throw new AccessError("not-found","Campaign not found.");
      const currentBody=rows.has(c.ref.id)?JSON.stringify(rows.get(c.ref.id)):null;
      if(c.expectedBody!==undefined&&currentBody!==c.expectedBody)throw new AccessError("conflict","Campaign source changed. Reload before retrying.");
      const screenKey=`${c.ref.tenantId}/${screeningId(c.ref.id)}`;
      if(c.screening&&(this.aclRows.get(screenKey)??null)!==c.screening.expected)throw new AccessError("conflict","Screening changed. Reload before retrying.");
      const serviceKey=`${c.ref.tenantId}/${servicesId(c.ref.id)}`;
      if(c.services&&(this.aclRows.get(serviceKey)??null)!==c.services.expected)throw new AccessError("conflict","Services changed. Reload before retrying.");
      const testKey=`${screeningTestBudgetRef.tenantId}/${screeningTestBudgetRef.id}`;
      if(c.testBudget&&(this.aclRows.get(testKey)??null)!==c.testBudget.expected)throw new AccessError("conflict","The fixed test budget changed.");
      const hostKey=`${hostingRegistryRef.tenantId}/${hostingRegistryRef.id}`;
      if(c.hosting&&(this.aclRows.get(hostKey)??null)!==c.hosting.expected)throw new AccessError("conflict","Hosting authority changed.");
      const parsedBody=c.body!==undefined?JSON.parse(c.body):undefined;
      if(c.next!==undefined)this.aclRows.set(key,c.next);
      if(c.screening)this.aclRows.set(screenKey,c.screening.next);
      if(c.services)this.aclRows.set(serviceKey,c.services.next);
      if(c.testBudget)this.aclRows.set(testKey,c.testBudget.next);
      if(c.hosting)this.aclRows.set(hostKey,c.hosting.next);
      if(c.body!==undefined)rows.set(c.ref.id,parsedBody);
      this.campaigns.set(c.ref.tenantId,rows);
    }
  };
  private service = new CampaignAccess(this.port);
  async access(s:Session,command:AccessCommand){return runAccess(this.service,s,command);}
  async screening(s:Session,command:ScreeningCommand){return runScreening(new CampaignScreening(this.service,this.port),s,command);}
  async services(s:Session,command:ServicesCommand){return runServices(new CampaignServices(this.service,this.port),s,command);}
  async saveCampaign(s: Session, c: TenantRecord) {const {access,...body}=c;await this.service.save(s,{tenantId:access?.tenantId??s.tenantId,id:c.id},c.name,JSON.stringify(body));}
  async listCampaigns(s: Session) {return (await this.service.list(s)).map(c=>({...JSON.parse(c.body),access:{tenantId:c.tenantId,role:c.role,owner:c.tenantId===s.tenantId}} as TenantRecord));}
  async getCampaign(s: Session, id: string, ownerTenant=s.tenantId) {const c=await this.service.read(s,{tenantId:ownerTenant,id});return {...JSON.parse(c.body!),access:{tenantId:ownerTenant,role:c.role,owner:ownerTenant===s.tenantId}} as TenantRecord;}

}

/** Signed session cookie value: base64(json).hmac. Secret comes from the environment. */
export function signSession(s: Session, secret: string, ttlMs = 12 * 3600_000) {
  const body = Buffer.from(JSON.stringify({ ...s, exp: Date.now() + ttlMs })).toString("base64url");
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}
export function readSession(token: string | undefined, secret: string): Session | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = createHmac("sha256", secret).update(body).digest("base64url");
  if (sig.length !== want.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
  try { const p = JSON.parse(Buffer.from(body, "base64url").toString()); return p.exp > Date.now() ? { email: p.email, tenantId: p.tenantId, ...(p.credentialVersion===undefined?{}:{credentialVersion:p.credentialVersion}) } : null; } catch { return null; }
}
