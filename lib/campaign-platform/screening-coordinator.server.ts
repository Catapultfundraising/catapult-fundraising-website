import "server-only";
import { AccessError, type CampaignRef } from "./access-model";
import type { CampaignStore, Session } from "./store";
import type { ScreeningInput } from "./screening-source";
import type { ScreeningCommand, ScreeningResult } from "./screening-model";
type Provider={submit:(id:string,input:ScreeningInput)=>Promise<ScreeningResult|null>;readStored:(id:string)=>Promise<ScreeningResult|null>};
export type ScreeningRuntime={enabled?:boolean;allowPaidSubmission?:boolean;allowStoredRead?:boolean;provider?:Provider};
/** No default provider or environment lookup. Production facade passes enabled:false.
 * Tests inject fictional provider responses; runtime activation is a separate approval. */
export class ScreeningCoordinator {
 constructor(private store:Pick<CampaignStore,"screening">,private runtime:ScreeningRuntime={}){}
 private guard(){if(!this.runtime.enabled||!this.runtime.provider)throw new AccessError("unavailable","Screening is not activated. No provider request was sent.");}
 private call(s:Session,c:ScreeningCommand){return this.store.screening(s,c);}
 async execute(s:Session,ref:CampaignRef,command:{op:string;cptid?:number;id?:string;decision?:"accept"|"reject";reason?:string;confirmed?:boolean;digest?:string;quantity?:number;totalCents?:number}){
  // Provider-free planning survives page closure. Browser cannot invoke internal
  // claims/finishes or a worker tick. Activation remains a separate code gate.
  if(["bulkList","bulkPrepare","bulkPause","bulkConsent"].includes(command.op)){
    const result=await this.call(s,{...command,ref});
    return command.op==="bulkList"?{...(result as object),runtimeActivated:!!(this.runtime.enabled&&this.runtime.provider)}:result;
  }
  this.guard();
  if(command.op==="bulkResume"){
    if(!this.runtime.allowPaidSubmission)throw new AccessError("unavailable","New searches are not approved.");
    return this.call(s,{...command,ref});
  }
  if(command.op==="list"||command.op==="prepare"||command.op==="review")return this.call(s,{...command,ref});
  if(!["submit","recover"].includes(command.op))throw new AccessError("invalid","Invalid screening operation.");
  const mode=command.op==="submit"?"submit":"recover";
  if(mode==="submit"&&!this.runtime.allowPaidSubmission||mode==="recover"&&!this.runtime.allowStoredRead)
    throw new AccessError("unavailable","This provider operation has not been approved. No request was sent.");
  const claimed=await this.call(s,{op:"claim",ref,id:command.id,mode}) as {id:string;token:string;input:ScreeningInput;mode:"submit"|"recover"};
  let result:ScreeningResult|null;
  try{
    // Recheck authoritative permission/source after durable claim, immediately
    // before entering the external await. The backend checks again on finish.
    const checked=await this.call(s,{op:"validate",ref,id:claimed.id,token:claimed.token}) as {id:string;input:ScreeningInput;mode:"submit"|"recover"};
    if(checked.id!==claimed.id||checked.mode!==mode)throw new AccessError("conflict","Screening claim changed.");
    result=mode==="submit"?await this.runtime.provider!.submit(checked.id,checked.input):
      await this.runtime.provider!.readStored(checked.id);
  }catch(error){
    // Any ambiguous submit is recovery-only, even if the caller cannot tell
    // whether the vendor accepted it. Never resend, retry or log provider error.
    try{await this.call(s,{op:"finish",ref,id:claimed.id,token:claimed.token,outcome:"ambiguous"});}catch{}
    if(error instanceof AccessError)throw error;
    throw new AccessError("unavailable","Screening outcome is unconfirmed. Use stored-profile recovery; do not resubmit.");
  }
  return this.call(s,{op:"finish",ref,id:claimed.id,token:claimed.token,
    outcome:result?"result":mode==="submit"?"no-match":"missing-stored",...(result?{result}:{})});
 }
 /** One durable unit per protected server tick; never a detached browser loop.
  * A scheduler must bind this caller/ref to the reviewed resumed actor. No
  * scheduler or credentials are installed by exposing this injectable owner. */
 async tick(s:Session,ref:CampaignRef){
  this.guard();
  if(!this.runtime.allowPaidSubmission)throw new AccessError("unavailable","New searches are not approved.");
  const next=await this.call(s,{op:"bulkNext",ref}) as {id:string|null;state:string};
  if(!next.id)return next;
  try{return await this.execute(s,ref,{op:"submit",id:next.id});}
  catch(error){
    try{await this.call(s,{op:"bulkPause",ref});}catch{/* Revoked actors cannot mutate the plan. */}
    throw error;
  }
 }
}
