import "server-only";
import {createHash} from "node:crypto";
import type {PortalClient} from "@/lib/portal-v2/clients";
import {DOC_CLIENTS,exact,generation,isObject,iso,sha} from "./documents";
import type {DocumentStore} from "./documents-store.server";

export const PRODUCTION_SOURCE_PREFIX="employee-cat-sources/production-held";
export type ProductionActivation={
 activationId:string;windowStart:string;windowEnd:string;
 clients:Record<PortalClient,{generation:string;manifestSha256:string}>;
};
const digest=(b:Uint8Array|string)=>createHash("sha256").update(b).digest("hex");
export function productionActivation():ProductionActivation|null{
 if(process.env.VERCEL_ENV!=="production"||process.env.EMPLOYEE_CAT_DOCUMENTS_PRODUCTION_ENABLED!=="1")return null;
 const raw=process.env.EMPLOYEE_CAT_DOCUMENTS_PRODUCTION_ACTIVATION;
 if(!raw||raw.length>8000)return null;
 let x:unknown;try{x=JSON.parse(raw);}catch{return null;}
 if(!isObject(x)||!exact(x,["activationId","windowStart","windowEnd","clients"])||!generation(x.activationId)||
 !iso(x.windowStart)||!iso(x.windowEnd)||x.windowStart.startsWith("0000")||x.windowEnd.startsWith("0000")||Date.parse(x.windowEnd)<=Date.parse(x.windowStart)||
 Date.parse(x.windowEnd)-Date.parse(x.windowStart)>3600_000||!isObject(x.clients)||
 !exact(x.clients,Array.from(DOC_CLIENTS)))return null;
 for(const c of DOC_CLIENTS){
  const a=x.clients[c];
  if(!isObject(a)||!exact(a,["generation","manifestSha256"])||!generation(a.generation)||!sha(a.manifestSha256))return null;
 }
 return x as ProductionActivation;
}
export const productionSealPath=(a:ProductionActivation)=>`${PRODUCTION_SOURCE_PREFIX}/activations/${a.activationId}/sealed.json`;
/** Canonical tuple order is independent of environment JSON property order. */
export const productionAllowlistDigest=(a:ProductionActivation)=>digest(JSON.stringify(DOC_CLIENTS.map(c=>[c,a.clients[c].generation,a.clients[c].manifestSha256])));
export const productionWindowOpen=(a:ProductionActivation,now=Date.now())=>now>=Date.parse(a.windowStart)&&now<Date.parse(a.windowEnd);
export function validProductionSeal(raw:Uint8Array,a:ProductionActivation):boolean{
 try{
  const x:unknown=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw));
  return isObject(x)&&exact(x,["activationId","allowlistSha256","sealedAt"])&&x.activationId===a.activationId&&
   x.allowlistSha256===productionAllowlistDigest(a)&&iso(x.sealedAt)&&Date.parse(x.sealedAt)<=Date.now()&&productionWindowOpen(a,Date.parse(x.sealedAt));
 }catch{return false;}
}
/** No corpus/text reads until the immutable same-allowlist seal exists. */
export async function productionSourcesReady(store:DocumentStore):Promise<ProductionActivation|null>{
 const a=productionActivation();if(!a)return null;
 const sealed=await store.read(productionSealPath(a),1000);
 return sealed&&validProductionSeal(sealed.bytes,a)?a:null;
}
