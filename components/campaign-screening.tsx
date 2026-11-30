"use client";
import { useEffect, useRef, useState } from "react";
import type { TenantRecord } from "@/lib/campaign-platform/tenant";
import { formatDollars } from "@/lib/gift-chart";
import type { ScreeningManifest } from "@/lib/campaign-platform/screening-model";
type PublicRequest=Omit<ScreeningManifest,"claim"|"previousDs">&{leaseUntil:number|null};
/** Internal staff workflow; no provider is configured in this preview release. */
export function CampaignScreeningPanel({campaign,onDenied,onReviewed}:{
 campaign:TenantRecord;onDenied:()=>void;onReviewed:()=>void;
}){
 const [requests,setRequests]=useState<PublicRequest[]|null>(null),[message,setMessage]=useState("Screening is not activated. No provider requests or charges are made by opening this panel.");
 const [busy,setBusy]=useState(false),[person,setPerson]=useState("");
 const epoch=useRef(0);
 useEffect(()=>()=>{epoch.current++;},[]);
 const ref={tenantId:campaign.access?.tenantId,id:campaign.id};
 async function run(command:Record<string,unknown>){
  const ticket=++epoch.current;setBusy(true);
  const live=()=>ticket===epoch.current;
  async function call(body:Record<string,unknown>){
   const r=await fetch("/api/campaign-platform/screening",{method:"POST",cache:"no-store",headers:{"content-type":"application/json"},body:JSON.stringify({...body,ref})});
   const j=await r.json().catch(()=>({}));
   if(!live())return null;
   if(r.status===401||r.status===403){setRequests(null);onDenied();return null;}
   if(!r.ok)throw Error(typeof j.error==="string"?j.error:"Screening could not be confirmed. Reload status before retrying.");
   return j;
  }
  try{
   const result=await call(command);if(!live()||result===null)return;
   if(command.op==="review"){onReviewed();if(!live())return;}
   const list=command.op==="list"?result:await call({op:"list"});if(!live()||list===null)return;
   setRequests(list.requests);setMessage(command.op==="list"?"Saved screening history loaded.":"Saved. No evidence is applied without explicit identity review.");
  }catch(error){if(live()){setRequests(null);setMessage((error as Error).message);}}
  finally{if(live())setBusy(false);}
 }
 if(!campaign.access||campaign.access.role==="viewer")return null;
 return <details className="mx-auto max-w-7xl px-6 py-3">
  <summary className="cursor-pointer text-sm font-semibold">DonorSearch screening (not activated)</summary>
  <section className="mt-3 space-y-3 rounded-lg border bg-white p-4 text-sm">
   <p>Screening must be separately activated and approved before provider access. Planning contacts do not grant access. Staff review the submitted identity against returned records; a capacity estimate is not willingness or verified wealth. The documented capacity estimate uses a five-year horizon, which may differ from your campaign.</p>
   <p role="status">{message}</p>
   <button disabled={busy} className="underline disabled:opacity-40" onClick={()=>void run({op:"list"})}>Check screening status / reload history</button>
   {requests!==null&&<>
    <label className="block">Saved person<select value={person} onChange={e=>setPerson(e.target.value)} className="ml-2 max-w-full rounded border p-2"><option value="">Choose a person</option>{campaign.constituents?.filter(c=>!c.excluded).map(c=><option key={c.cptid} value={c.cptid}>{c.name}</option>)}</select></label>
    <p>Preparation saves an immutable request and does not submit it. The saved source must supply first name, last name and state. No guessed name splitting. A changed identity requires a new prepared request; ambiguous submissions are recoverable only, never resubmitted.</p>
    <button disabled={busy||!person} className="underline disabled:opacity-40" onClick={()=>void run({op:"prepare",cptid:Number(person)})}>Prepare selected identity (no provider call)</button>
    {requests.map(r=><article key={r.id} className="space-y-2 border-t py-3">
     <h3 className="font-semibold">{campaign.constituents?.find(c=>c.cptid===r.cptid)?.name??"Source person no longer present"} · {r.status}</h3>
     <p>Request {r.id}. Submitted identity: {r.input.firstName} {r.input.lastName}, {[r.input.homeStreetAddress,r.input.homeCity,r.input.homeState,r.input.homeZip].filter(Boolean).join(", ")}.</p>
     {r.status==="queued"&&<button disabled={busy} className="underline" onClick={()=>{if(window.confirm("Provider submission may incur a charge. Submit this saved identity once?"))void run({op:"submit",id:r.id});}}>Submit once (provider approval required)</button>}
     {r.status==="recovery-required"&&<button disabled={busy} className="underline" onClick={()=>void run({op:"recover",id:r.id})}>Recover stored profile only (no resubmission)</button>}
     {r.status==="submitting"&&<p>A submission/recovery claim is active. Reload status after it completes. Do not resubmit.</p>}
     {r.result&&<><p>Returned estimate: {r.result.estimatedCapacity===null?"Not supplied":formatDollars(r.result.estimatedCapacity)}; rating {r.result.rating||"not supplied"}; source horizon {r.result.capacityHorizonYears} years. Identity match requires review.</p>
      {r.result.identityEvidence.length?r.result.identityEvidence.map((e,i)=><p key={i}>{e.section}: {e.name}; {[e.address,e.city,e.state].filter(Boolean).join(", ")}. Match indicator: {e.quality||"not supplied"}.</p>):<p>No underlying identity evidence returned. Summary alone cannot be accepted.</p>}</>}
     {r.review&&<p>Staff {r.review.decision}: {r.review.reason}</p>}
     {["review-required","accepted","queued","stale","recovery-required"].includes(r.status)&&<form className="space-y-2" onSubmit={e=>{
      e.preventDefault();const f=new FormData(e.currentTarget);
      void run({op:"review",id:r.id,decision:String(f.get("decision")),reason:String(f.get("reason")),confirmed:f.get("confirmed")==="on"});
     }}>
      <label className="block">Evidence review<select name="decision" className="ml-2 rounded border p-2">{["review-required","accepted"].includes(r.status)&&r.result?.identityEvidence.length&&r.result.estimatedCapacity!==null?<option value="accept">Accept reviewed identity and estimate</option>:null}<option value="reject">Reject identity/evidence</option></select></label>
      <label className="block">Review reason<textarea required maxLength={2000} name="reason" className="block w-full rounded border p-2" /></label>
      <label className="block"><input required type="checkbox" name="confirmed" /> I compared the source identity with returned evidence and reviewed the estimate/horizon. Acceptance does not approve an ask or change gifts.</label>
      <button disabled={busy} className="underline disabled:opacity-40">Save identity review</button>
     </form>}
    </article>)}
   </>}
  </section>
 </details>;
}
