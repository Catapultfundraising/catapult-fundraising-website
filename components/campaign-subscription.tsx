"use client";
import { useEffect, useRef, useState } from "react";
import type { TenantRecord } from "@/lib/campaign-platform/tenant";
import { subscriptionCents, SUBSCRIPTION_TERMS, type SubscriptionSelection, type SubscriptionProjection } from "@/lib/campaign-platform/subscription-types";
type Receipt={id:string;mode:"test";plan:SubscriptionSelection["plan"];cadence:SubscriptionSelection["cadence"];amountCents:number;creation:string;url:string|null;cancellation:string;unresolvedEvents?:number;projection:SubscriptionProjection};
const button="rounded border px-3 py-2 text-sm disabled:opacity-40";
const money=(cents:number)=>(cents/100).toLocaleString("en-US",{style:"currency",currency:"USD"});
/** Admin billing controls. Hosted card entry only; runtime remains disabled until a separate reviewed installation. */
export function CampaignSubscription(props:{campaign:TenantRecord;onDenied:()=>void}) {
  const {campaign}=props;
  return <SubscriptionControls key={JSON.stringify([campaign.access?.tenantId,campaign.id,campaign.access?.role,campaign.access?.subscription])} {...props} />;
}
function SubscriptionControls({campaign,onDenied}:{campaign:TenantRecord;onDenied:()=>void}) {
  const [selection,setSelection]=useState<SubscriptionSelection>({plan:"standard",cadence:"monthly"});
  const [rows,setRows]=useState<Receipt[]>([]),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false);
  const [message,setMessage]=useState("Subscription checkout is disabled. These are TEST controls, not live billing.");
  const epoch=useRef(0),request=useRef<string|null>(null);
  const scope=JSON.stringify([campaign.access?.tenantId,campaign.id,campaign.access?.role]),active=useRef(scope);
  if(active.current!==scope){active.current=scope;epoch.current++;}
  useEffect(()=>()=>{epoch.current++;},[]);
  if(campaign.access?.role!=="administrator")return null;
  async function run(op:"history"|"create"|"reconcile"|"cancel",row?:Receipt){
    const ticket=++epoch.current,live=()=>ticket===epoch.current&&active.current===scope;
    if(op==="create"){
      if(!window.confirm(`Create a TEST checkout for ${money(subscriptionCents(selection))} ${selection.cadence==="monthly"?"each month":"for 12 prepaid months"}? Guided setup is separate for each new campaign. No live charge or automatic annual renewal.`))return;
      if(!request.current)return;
    }
    if(op==="cancel"&&!window.confirm("Request cancellation at the end of the already paid period? No unused prepaid refund. An uncertain cancellation must be reconciled, not retried."))return;
    setBusy(true);
    try{
      const response=await fetch("/api/campaign-platform/subscription",{method:"POST",cache:"no-store",headers:{"content-type":"application/json"},
        body:JSON.stringify({op,ref:{tenantId:campaign.access!.tenantId,id:campaign.id},...(op==="history"?{}:{id:row?.id??request.current}),
          ...(op==="create"?{selection,confirmed:true}:{})})});
      const result=await response.json();if(!live())return;
      if(response.status===401||response.status===403){setRows([]);setLoaded(false);onDenied();return;}
      if(!response.ok)throw Error(result.error??"Billing result is unconfirmed. Reload saved history before taking further action.");
      const next=op==="history"?result.enrollments:[...rows.filter(r=>r.id!==result.id),result];
      setRows(next);setLoaded(true);
      setMessage(op==="create"?"TEST checkout saved. Provider verification, not the return URL, establishes payment.":
        op==="cancel"?"Cancellation request recorded. Review the server-confirmed state; no refund or repeat dispatch is assumed.":
        "Saved TEST billing history loaded. Exceptional refund, dispute and past-due access require review.");
    }catch(e){if(live()){setMessage((e as Error).message);if(op==="history")setLoaded(false);}}
    finally{if(live())setBusy(false);}
  }
  return <details className="mt-3 rounded border bg-white p-3 text-sm">
    <summary className="cursor-pointer font-semibold">Subscription &amp; billing · TEST only</summary>
    <div className="mt-3 space-y-3">
      <p>Guided setup is $4,999 for each new campaign and must have a confirmed saved TEST receipt before enrollment. It is not charged again by subscription renewal. Training and PIRs are separate.</p>
      <p>{money(subscriptionCents({plan:"standard",cadence:"monthly"}))}/month without hosting, or {money(subscriptionCents({plan:"hosted",cadence:"monthly"}))}/month with hosting. Twelve months prepaid receives {SUBSCRIPTION_TERMS.discountPercent}% off the subscription only.</p>
      <p>Cancellation takes effect at paid-period end. No unused prepaid refund. Prepaid annual service expires unless you explicitly renew; it never automatically renews or converts to monthly. After service ends, downloads remain available for 30 days. Hosting publication still requires its separate approval.</p>
      <button className={button} disabled={busy} onClick={()=>void run("history")}>Load saved TEST subscription history</button>
      <div className="flex flex-wrap gap-3">
        <label>Plan<select className="ml-2 rounded border p-2" value={selection.plan} disabled={busy||request.current!==null}
          onChange={e=>setSelection({...selection,plan:e.target.value as SubscriptionSelection["plan"]})}><option value="standard">Without hosting</option><option value="hosted">With hosting</option></select></label>
        <label>Payment period<select className="ml-2 rounded border p-2" value={selection.cadence} disabled={busy||request.current!==null}
          onChange={e=>setSelection({...selection,cadence:e.target.value as SubscriptionSelection["cadence"]})}><option value="monthly">Monthly</option><option value="prepaid12">12 months prepaid</option></select></label>
      </div>
      <p>Subscription amount: {money(subscriptionCents(selection))}. Setup and training are not included in this amount.</p>
      <button className={button} disabled={busy||request.current!==null} onClick={()=>{
        request.current=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join("");
        setMessage("Local review reference prepared. No request or checkout has been sent. This exact reference and selection need separate server approval before dispatch.");
      }}>Prepare subscription review reference</button>
      {request.current&&<p className="break-all text-xs">Proposed subscription reference: {request.current}. {selection.plan} / {selection.cadence}. This is a local draft, not authority or payment.</p>}
      <button className={button} disabled={busy||!loaded||request.current===null} onClick={()=>void run("create")}>Review / create secure TEST checkout</button>
      {rows.map(row=><article key={row.id} className="space-y-2 border-t pt-3">
        <h3 className="font-semibold">{row.plan==="hosted"?"With hosting":"Without hosting"} · {row.cadence==="monthly"?"Monthly":"12 months prepaid"} · {money(row.amountCents)}</h3>
        <p>TEST state: {row.projection.state}. Cancellation: {row.cancellation}. {row.projection.serviceEnd?`Paid service ends ${new Date(row.projection.serviceEnd).toLocaleDateString("en-US")}.`:"No paid coverage confirmed."}</p>
        {row.projection.downloadUntil&&<p>Download window ends {new Date(row.projection.downloadUntil).toLocaleDateString("en-US")}.</p>}
        {!!row.unresolvedEvents&&<p role="status">A provider event needs reconciliation. Previously confirmed coverage is shown; no new payment or recovery is inferred.</p>}
        <div className="flex flex-wrap gap-2">
          {row.url&&<a className="underline" href={row.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Open Stripe-hosted TEST checkout</a>}
          <button className={button} disabled={busy} onClick={()=>void run("reconcile",row)}>Verify with provider / reconcile</button>
          <button className={button} disabled={busy||!row.projection.service||row.cancellation!=="none"} onClick={()=>void run("cancel",row)}>Cancel at paid-period end</button>
        </div><p className="break-all text-xs">Enrollment reference: {row.id}</p>
      </article>)}
      <p role="status">{message}</p>
      <p className="text-xs">Activation dates, past-due recovery, plan changes and exceptional refund/dispute outcomes are not assumed. No card number is collected by Launch. Review uncertain receipts without creating another checkout.</p>
    </div>
  </details>;
}
