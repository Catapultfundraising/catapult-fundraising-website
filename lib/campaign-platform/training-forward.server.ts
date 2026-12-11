import "server-only";
import { AccessError,type Principal } from "./access-model";
import { reviewedTrainingApproval,trainingGate,trainingCommand,type TrainingApproval,type TrainingRuntime } from "./training-policy.server";
import { runtimeIdentity } from "./subscription-approval-package.server";
export async function forwardTraining(command:unknown,options:{actor:Principal;current:()=>Promise<Principal|null>;approval?:()=>TrainingApproval|null;
 runtime?:()=>TrainingRuntime;now?:()=>number;wire?:typeof fetch;secret?:()=>string|undefined}){
 const approval=options.approval??reviewedTrainingApproval,source=approval(),a=source?structuredClone(source):null;
 const gate=()=>{trainingGate(a,"website",options.actor,(command as {ref:any})?.ref,(options.runtime??runtimeIdentity)(),(options.now??Date.now)());if(JSON.stringify(a)!==JSON.stringify(approval()))throw new AccessError("unavailable","Training approval changed.");};
 gate();trainingCommand(a!,command);const secret=(options.secret??(()=>process.env.PORTAL_WRITE_SECRET))();if(!secret)throw new AccessError("unavailable","Training store unavailable.");
 const response=await(options.wire??fetch)(`${a!.backendOrigin}/api/campaign-platform/training`,{method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(45000),
  headers:{authorization:`Bearer ${secret}`,"content-type":"application/json"},body:JSON.stringify({actor:options.actor,command})});gate();
 const result=await response.json();gate();const current=await options.current();gate();
 if(!current||current.email!==options.actor.email||current.tenantId!==options.actor.tenantId)throw new AccessError("denied","Sign in again.");return {status:response.status,result};
}
