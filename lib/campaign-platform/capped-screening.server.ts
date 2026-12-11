import "server-only";
import { AccessError,type Principal } from "./access-model";
import { requireTestScope,requireTestRelease,testScopeDigest,type ScreeningTestScope } from "./screening-test-policy";
import type { CampaignStore } from "./store";
import type { ScreeningResult } from "./screening-model";
import type { ScreeningInput } from "./screening-source";
import { createScreeningTransport } from "./screening-transport.server";
type Provider={submit:(id:string,input:ScreeningInput)=>Promise<ScreeningResult|null>;readStored:(id:string)=>Promise<ScreeningResult|null>};
type Runtime={environment?:string;branch?:string;release?:string};
/** Manual one-person test only; never enables the ordinary coordinator/batch. */
export class CappedScreeningCoordinator{
 private readonly scope:ScreeningTestScope|null;
 constructor(private store:Pick<CampaignStore,"screening">,scope:ScreeningTestScope|null,private options:{
  now?:()=>number;runtime:()=>Runtime;allowSearch?:boolean;allowRead?:boolean;provider?:Provider;
 }){this.scope=scope?structuredClone(scope):null;}
 async execute(actor:Principal,op:"status"|"submit"|"recover"){
  const scope=requireTestScope(this.scope,(this.options.now??Date.now)(),actor,undefined,op==="status");
  requireTestRelease(scope,"website",this.options.runtime());
  const call=(command:Record<string,unknown>)=>this.store.screening(actor,{...command,ref:scope.ref,testScopeDigest:testScopeDigest(scope)} as never);
  if(op==="status")return call({op:"testStatus"});
  if(!["submit","recover"].includes(op)||!this.options.provider||op==="submit"&&!this.options.allowSearch||op==="recover"&&!this.options.allowRead)
    throw new AccessError("unavailable","This bounded provider operation is not activated or approved.");
  const mode=op==="submit"?"submit":"recover";
  const claimed=await call({op:"testClaim",id:scope.requestId,mode}) as {id:string;token:string;mode:string;input:ScreeningInput};
  let result:ScreeningResult|null;
  try{
   // Local release/window and authoritative cap/source/role check immediately
   // before wire. No catch path retries or refunds an uncertain reservation.
   requireTestScope(this.scope,(this.options.now??Date.now)(),actor);
   requireTestRelease(scope,"website",this.options.runtime());
   const checked=await call({op:"testValidate",id:scope.requestId,token:claimed.token}) as {id:string;mode:string;input:ScreeningInput};
   if(claimed.id!==scope.requestId||checked.id!==scope.requestId||checked.mode!==mode)
     throw new AccessError("conflict","The bounded test claim changed.");
   // Validation itself awaits remote storage. Its response may arrive after
   // the absolute window/reviewed release changed; recheck at the wire edge.
   requireTestScope(this.scope,(this.options.now??Date.now)(),actor);
   requireTestRelease(scope,"website",this.options.runtime());
   result=mode==="submit"?await this.options.provider.submit(checked.id,checked.input):await this.options.provider.readStored(checked.id);
  }catch(error){
   try{await call({op:"testFinish",id:scope.requestId,token:claimed.token,outcome:"ambiguous"});}catch{/* Keep original reservation for reconciliation. */}
   if(error instanceof AccessError)throw error;
   throw new AccessError("unavailable","The bounded test outcome is uncertain. Its original ID and full operation ceiling remain reserved; do not resend.");
  }
  requireTestScope(this.scope,(this.options.now??Date.now)(),actor,undefined,true);
  requireTestRelease(scope,"website",this.options.runtime());
  return call({op:"testFinish",id:scope.requestId,token:claimed.token,
   outcome:result?"result":mode==="submit"?"no-match":"missing-stored",...(result?{result}:{})});
 }
}
/** Minimal future secure key constructor. Guard first; never log/copy the key.
 * Current source config/gates are null/false, so no deployed caller reaches it. */
export function createApprovedTestProvider(scope:ScreeningTestScope|null,options:{
 runtime:()=>Runtime;now?:()=>number;allowSearch:boolean;allowRead:boolean;key?:()=>string|undefined;fetcher?:typeof fetch;
}){
 const checked=requireTestScope(scope,(options.now??Date.now)());requireTestRelease(checked,"website",options.runtime());
 if(!options.allowSearch&&!options.allowRead)throw new AccessError("unavailable","The bounded provider operations remain off.");
 const key=(options.key??(()=>process.env.LAUNCH_DS_PREVIEW_API_KEY))();
 if(!key)throw new AccessError("unavailable","The isolated preview provider credential is not provisioned.");
 return createScreeningTransport({enabled:true,allowPaidSubmission:options.allowSearch,apiKey:key,fetcher:options.fetcher});
}
