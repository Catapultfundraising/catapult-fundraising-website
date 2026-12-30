"use client";
import { useEffect, useRef, useState } from "react";
import type { TenantRecord } from "@/lib/campaign-platform/tenant";
import { formatDollars } from "@/lib/gift-chart";
import type { CampaignScreening, ScreeningManifest } from "@/lib/campaign-platform/screening-model";
type PublicRequest=Omit<ScreeningManifest,"claim"|"previousDs">&{leaseUntil:number|null};
type BulkView=Awaited<ReturnType<CampaignScreening["bulkList"]>>&{runtimeActivated:boolean};
/** Internal staff workflow; provider operations require a server-only activation. */
export function CampaignScreeningPanel({campaign,onDenied,onReviewed}:{
 campaign:TenantRecord;onDenied:()=>void;onReviewed:()=>void;
}){
 const [requests,setRequests]=useState<PublicRequest[]|null>(null),[message,setMessage]=useState("Screening is not activated. No provider requests or charges are made by opening this panel.");
 const [busy,setBusy]=useState(false),[person,setPerson]=useState("");
 const [bulk,setBulk]=useState<BulkView|null>(null);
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
   if(r.status===401||r.status===403){setRequests(null);setBulk(null);onDenied();return null;}
   if(!r.ok)throw Error(typeof j.error==="string"?j.error:"Screening could not be confirmed. Reload status before retrying.");
   return j;
  }
  try{
   const result=await call(command);if(!live()||result===null)return;
   if(String(command.op).startsWith("bulk")){
    const view=command.op==="bulkList"?result:await call({op:"bulkList"});if(!live()||view===null)return;
    setBulk(view);setMessage(command.op==="bulkConsent"?"Exact excess quantity approved and saved. No customer charge or provider request was made.":view.runtimeActivated?"Saved whole-file plan loaded. Resume permits the approved server runner to advance it. Reload this plan to check saved progress.":"Saved whole-file screening plan loaded. Runtime is not activated; no automatic execution is installed.");
    return;
   }
   if(command.op==="review"){onReviewed();if(!live())return;}
   const list=command.op==="list"?result:await call({op:"list"});if(!live()||list===null)return;
   setRequests(list.requests);setMessage(command.op==="list"?"Saved screening history loaded.":"Saved. No evidence is applied without explicit identity review.");
  }catch(error){if(live()){setRequests(null);setBulk(null);setMessage((error as Error).message);}}
  finally{if(live())setBusy(false);}
 }
 if(!campaign.access||campaign.access.role==="viewer")return null;
 return <details className="mx-auto max-w-7xl px-6 py-3">
  <summary className="cursor-pointer text-sm font-semibold">DonorSearch screening{bulk?.runtimeActivated?"":" (not activated)"}</summary>
  <section className="mt-3 space-y-3 rounded-lg border bg-white p-4 text-sm">
   <p>Screening must be separately activated and approved before provider access. Planning contacts do not grant access. Staff review the submitted identity against returned records; a capacity estimate is not willingness or verified wealth. The documented capacity estimate uses a five-year horizon, which may differ from your campaign.</p>
   <p role="status">{message}</p>
   <section aria-label="Whole-file screening plan" className="space-y-3 border-y py-3">
    <h3 className="font-semibold">Whole-file screening plan &amp; campaign allowance</h3>
    <p>Prepare the saved file without sending it. The included 2,000 prospects cover the full campaign, not each month. Additional first searches are $0.40 each and require an administrator&apos;s exact quantity approval. This is not a payment or a provider order.</p>
    <button disabled={busy} className="underline disabled:opacity-40" onClick={()=>void run({op:"bulkList"})}>Load whole-file plan &amp; allowance</button>
    {bulk&&<>
     <p>{bulk.usage.accepted.toLocaleString()} vendor-accepted first searches (including no-match). {bulk.usage.pendingReconciliation.toLocaleString()} submitted outcomes reserved pending reconciliation. {bulk.usage.reserved.toLocaleString()} total campaign places used/reserved; {bulk.usage.excessReserved.toLocaleString()} beyond the included 2,000. A claim reserves a place before dispatch; an uncertain outcome is never permission to send again. No customer billing is activated.</p>
     <p className="font-semibold">{bulk.runtimeActivated?"Runtime available for this account and saved plan during its approved window. Resume allows provider requests from the separately scheduled server runner.":"Runtime not activated. Plans are saved/paused; no background execution or provider access is installed in this preview."}</p>
     <button disabled={busy||bulk.batch?.state==="running"} className="underline disabled:opacity-40" onClick={()=>void run({op:"bulkPrepare"})}>Prepare / refresh whole saved file (no provider call)</button>
     {bulk.batch&&<>
      <p>Plan {bulk.batch.id}: <strong>{bulk.batch.state}</strong>. {bulk.batch.items.length.toLocaleString()} saved people; {bulk.batch.quote.newProspects.toLocaleString()} queued first searches. Estimated additional quantity: {bulk.batch.quote.quantity.toLocaleString()} at $0.40 = ${(bulk.batch.quote.totalCents/100).toFixed(2)}. Quantity and price are checked again by the server.</p>
      <p>Full-file progress: {Object.entries(bulk.batch.progress??{}).map(([status,count])=>`${status}: ${count.toLocaleString()}`).join(" · ")||"No people in the saved plan."}</p>
      <p>Changed input for an already-submitted prospect is held, not re-screened. Missing first/last/state or excluded records remain held; correct the saved identity in Constituent source &amp; identity, then explicitly refresh the paused plan. Existing searches and recovery IDs are retained.</p>
      {bulk.batch.items.some(i=>i.status==="recovery-required"||i.status==="submitting")&&<p>An active/uncertain request requires reconciliation by its original ID. Never resend. Pausing cannot cancel an already-dispatched vendor request.</p>}
      <button disabled={busy} className="mr-4 underline" onClick={()=>void run({op:"bulkPause"})}>Pause before next submission</button>
      <button disabled={busy||!bulk.runtimeActivated} className="underline disabled:opacity-40" onClick={()=>void run({op:"bulkResume"})}>Resume approved runtime</button>
      {bulk.batch.quote.quantity>0&&campaign.access.role==="administrator"&&<form key={bulk.batch.quote.digest} className="space-y-2" onSubmit={e=>{
       e.preventDefault();if(!bulk.batch)return;
       void run({op:"bulkConsent",digest:bulk.batch.quote.digest,quantity:bulk.batch.quote.quantity,totalCents:bulk.batch.quote.totalCents,confirmed:true});
      }}>
       <label className="block"><input required type="checkbox" /> I approve this exact additional quantity of {bulk.batch.quote.quantity} at $0.40 each, totaling ${(bulk.batch.quote.totalCents/100).toFixed(2)}, for this saved plan. No customer charge or screening submission is made now.</label>
       <button disabled={busy||bulk.batch.state!=="paused"} className="underline disabled:opacity-40">Save administrator quantity approval</button>
      </form>}
      {bulk.batch.consent&&<p>Saved approval: {bulk.batch.consent.quantity} additional prospects, ${(bulk.batch.consent.totalCents/100).toFixed(2)} total. A changed plan/quantity requires renewed approval. Approval does not activate the runtime or charge a card.</p>}
      <ul className="max-h-64 overflow-auto">{bulk.batch.items.slice(0,30).map(i=><li key={i.cptid}>{campaign.constituents?.find(c=>c.cptid===i.cptid)?.name??`CPTID ${i.cptid}`} · {i.status}{i.requestId?` · request ${i.requestId}`:""}</li>)}</ul>
      {bulk.batch.items.length>30&&<p>Showing the first 30 people. Progress and allowance totals include the full saved plan.</p>}
     </>}
    </>}
   </section>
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
