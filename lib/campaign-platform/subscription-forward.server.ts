import "server-only";
import { AccessError, type Principal } from "./access-model";
import { reviewedSubscriptionApproval, subscriptionGate, subscriptionCommandGate, type SubscriptionApproval, type SubscriptionRuntimeIdentity } from "./subscription-policy.server";
// Real same-origin route calls this closed JSON sender. No browser price, actor or paid override.
export async function forwardSubscription(command:unknown,options:{
  actor:Principal|null;current:()=>Promise<Principal|null>;secret:()=>string|undefined;
  approval?:()=>SubscriptionApproval|null;runtime:SubscriptionRuntimeIdentity;now?:()=>number;wire?:typeof fetch;
}) {
  const get=options.approval??reviewedSubscriptionApproval,a=get();const now=options.now??Date.now;
  if(!a)throw new AccessError("unavailable","Subscription TEST checkout is disabled.");
  const actor=options.actor;
  if(!actor)throw new AccessError("denied","Sign in required.");
  const ref=(command as {ref?:any})?.ref;
  const gate=()=>{subscriptionGate(a,"website",actor,ref,options.runtime,now());
    if(JSON.stringify(a)!==JSON.stringify(get()))throw new AccessError("unavailable","Subscription approval changed.");};
  gate();subscriptionCommandGate(a,command);const secret=options.secret();if(!secret)throw new AccessError("unavailable","Subscription transport unavailable.");
  const r=await (options.wire??fetch)(`${a.backendOrigin}/api/campaign-platform`,{method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(45000),
    headers:{authorization:`Bearer ${secret}`,"content-type":"application/json"},body:JSON.stringify({action:"campaignSubscription",actor,command})});
  gate();const result=await r.json();gate();
  const current=await options.current();gate();
  if(!current||current.email!==actor.email||current.tenantId!==actor.tenantId)throw new AccessError("denied","Account changed. Reload before continuing.");
  return {status:r.status,result};
}
