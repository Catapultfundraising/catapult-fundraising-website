// Server policy/protocol only. No environment, credential, provider or SQL access.
import { createHash,randomBytes } from "node:crypto";
import { AccessError,validCampaignId,type Principal,type CampaignRef } from "./access-model";
export type ScreeningSqlTarget={configuredServer:string;observedServer:string;database:string;principal:string};
export type ScreeningTestScope={version:1;actor:Principal;ref:CampaignRef;cptid:number;recordKey:string;requestId:string;
 inputDigest:string;previousDsDigest:string;issuedAt:number;expiresAt:number;websiteRelease:string;backendRelease:string;
 target:ScreeningSqlTarget;tariffs:{searchCeilingCents:number;readCeilingCents:number;evidenceSha256:string;verifiedAt:number}};
export type TestReservation={id:string;mode:"submit"|"recover";at:number;ceilingCents:number;claimHash:string;
 outcome:null|"result"|"no-match"|"ambiguous"|"missing-stored"};
export type ScreeningTestBudget={scopeDigest:string;requestId:string;reservations:TestReservation[]};
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const exact=(v:object,keys:string[])=>Object.keys(v).sort().join("|")===keys.slice().sort().join("|");
const text=(v:unknown,n:number):v is string=>typeof v==="string"&&v.trim()===v&&v.length>0&&v.length<=n&&!/[\u0000-\u001f\u007f]/.test(v);
const hex=(v:unknown,n:number):v is string=>typeof v==="string"&&new RegExp(`^[0-9a-f]{${n}}$`).test(v);
const epoch=(v:unknown):v is number=>Number.isSafeInteger(v)&&Number(v)>0;
const cents=(v:unknown):v is number=>Number.isSafeInteger(v)&&Number(v)>=0&&Number(v)<=100;
const stop=(message:string):never=>{throw new AccessError("unavailable",message);};
export const testHash=(s:string)=>createHash("sha256").update(s).digest("hex");
export function validSqlTarget(v:unknown):v is ScreeningSqlTarget{
 return obj(v)&&exact(v,["configuredServer","observedServer","database","principal"])&&Object.values(v).every(s=>text(s,256));
}
export function validScreeningTestScope(v:unknown):v is ScreeningTestScope{
 if(!obj(v)||!exact(v,["version","actor","ref","cptid","recordKey","requestId","inputDigest","previousDsDigest","issuedAt","expiresAt","websiteRelease","backendRelease","target","tariffs"])||
 v.version!==1||!obj(v.actor)||!exact(v.actor,["email","tenantId"])||!text(v.actor.email,254)||v.actor.email!==v.actor.email.toLowerCase()||
 !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.actor.email)||!text(v.actor.tenantId,64)||!/^[a-z0-9-]{2,64}$/.test(v.actor.tenantId)||
 !obj(v.ref)||!exact(v.ref,["tenantId","id"])||!text(v.ref.tenantId,64)||!/^[a-z0-9-]{2,64}$/.test(v.ref.tenantId)||!validCampaignId(v.ref.id)||
 !Number.isSafeInteger(v.cptid)||Number(v.cptid)<100001||!text(v.recordKey,512)||!hex(v.requestId,20)||
 !hex(v.inputDigest,64)||!hex(v.previousDsDigest,64)||!epoch(v.issuedAt)||!epoch(v.expiresAt)||v.expiresAt<=v.issuedAt||
 !hex(v.websiteRelease,40)||!hex(v.backendRelease,40)||!validSqlTarget(v.target)||!obj(v.tariffs)||
 !exact(v.tariffs,["searchCeilingCents","readCeilingCents","evidenceSha256","verifiedAt"])||
 !cents(v.tariffs.searchCeilingCents)||!cents(v.tariffs.readCeilingCents)||!hex(v.tariffs.evidenceSha256,64)||
 !epoch(v.tariffs.verifiedAt)||v.tariffs.verifiedAt>v.issuedAt)return false;
 return v.tariffs.searchCeilingCents+2*v.tariffs.readCeilingCents<=100;
}
// Canonical explicit field order, not caller property-order or claimed digest.
export function testScopeDigest(s:ScreeningTestScope){
 return testHash(JSON.stringify([s.version,[s.actor.email,s.actor.tenantId],[s.ref.tenantId,s.ref.id],s.cptid,s.recordKey,s.requestId,
 s.inputDigest,s.previousDsDigest,s.issuedAt,s.expiresAt,s.websiteRelease,s.backendRelease,
 [s.target.configuredServer,s.target.observedServer,s.target.database,s.target.principal],
 [s.tariffs.searchCeilingCents,s.tariffs.readCeilingCents,s.tariffs.evidenceSha256,s.tariffs.verifiedAt]]));
}
export function requireTestScope(s:ScreeningTestScope|null,now:number,actor?:Principal,ref?:CampaignRef,allowFinish=false):ScreeningTestScope{
 if(!validScreeningTestScope(s)||!epoch(now)||now<s.issuedAt||!allowFinish&&now>=s.expiresAt)
   return stop("The bounded screening test is not configured or its approved window has ended. No provider operation is permitted.");
 if(actor&&(actor.email!==s.actor.email||actor.tenantId!==s.actor.tenantId)||ref&&(ref.id!==s.ref.id||ref.tenantId!==s.ref.tenantId))
   throw new AccessError("denied","This account or campaign is not approved for the bounded screening test.");
 return s;
}
export function requireTestRelease(s:ScreeningTestScope,side:"website"|"backend",runtime:{environment?:string;branch?:string;release?:string}){
 if(runtime.environment!=="preview"||runtime.branch!==(side==="website"?"campaign-platform-slice":"feat/campaign-platform-store")||
 runtime.release!==(side==="website"?s.websiteRelease:s.backendRelease))
   return stop("The bounded screening test release does not match its reviewed preview configuration.");
}
export function validTestBudget(v:unknown,requests:{id:string}[]):v is ScreeningTestBudget{
 if(!obj(v)||!exact(v,["scopeDigest","requestId","reservations"])||!hex(v.scopeDigest,64)||!hex(v.requestId,20)||
 !requests.some(r=>r.id===v.requestId)||!Array.isArray(v.reservations)||!v.reservations.length||v.reservations.length>3)return false;
 const ids=new Set<string>(),claims=new Set<string>();let searches=0,reads=0,total=0;
 for(const r of v.reservations){
  if(!obj(r)||!exact(r,["id","mode","at","ceilingCents","claimHash","outcome"])||!hex(r.id,20)||ids.has(r.id)||!hex(r.claimHash,64)||claims.has(r.claimHash)||
    !["submit","recover"].includes(String(r.mode))||!epoch(r.at)||!cents(r.ceilingCents)||![null,"result","no-match","ambiguous","missing-stored"].includes(r.outcome as null|string))return false;
  ids.add(r.id);claims.add(r.claimHash);if(r.mode==="submit")searches++;else reads++;total+=r.ceilingCents;
 }
 return searches<=1&&reads<=2&&total<=100;
}
export function reserveTestOperation(prior:ScreeningTestBudget|undefined,s:ScreeningTestScope,mode:"submit"|"recover",claimHash:string,now:number){
 const digest=testScopeDigest(s);
 if(prior&&(prior.scopeDigest!==digest||prior.requestId!==s.requestId))return stop("The original test reservation cannot be replaced or reset by changed configuration.");
 const budget:ScreeningTestBudget=prior??{scopeDigest:digest,requestId:s.requestId,reservations:[]};
 const searches=budget.reservations.filter(r=>r.mode==="submit").length,reads=budget.reservations.length-searches;
 const ceiling=mode==="submit"?s.tariffs.searchCeilingCents:s.tariffs.readCeilingCents;
 if(mode==="submit"&&searches>=1||mode==="recover"&&reads>=2||budget.reservations.reduce((n,r)=>n+r.ceilingCents,0)+ceiling>100)
   return stop("The bounded screening operation or dollar cap has been reserved. No further provider call is permitted.");
 // Even expired/pre-wire/ambiguous reservations retain their whole ceiling.
 budget.reservations.push({id:randomBytes(10).toString("hex"),mode,at:now,ceilingCents:ceiling,claimHash,outcome:null});
 return budget;
}
export function testBudgetSummary(b:ScreeningTestBudget|undefined){
 return {searchesReserved:b?.reservations.filter(r=>r.mode==="submit").length??0,
 readsReserved:b?.reservations.filter(r=>r.mode==="recover").length??0,
 ceilingCentsReserved:b?.reservations.reduce((n,r)=>n+r.ceilingCents,0)??0,
 uncertainReservations:b?.reservations.filter(r=>r.outcome===null||r.outcome==="ambiguous"||r.outcome==="missing-stored").length??0};
}
