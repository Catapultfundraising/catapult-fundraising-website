"use client";
import { useEffect,useRef,useState } from "react";
import type { TenantRecord } from "@/lib/campaign-platform/tenant";
import { LAUNCH_OFFER,launchDollars } from "@/lib/campaign-platform/sales-catalog";
type Purchase={id:string;state:string;url:string|null;purchase:string;handoff:null|{status:string;training:string;delivery:string}};
/** Independent training purchase. No setup charge, travel charge or scheduling action. */
export function CampaignTraining({campaign,onDenied}:{campaign:TenantRecord;onDenied:()=>void}){
 const [busy,setBusy]=useState(false),[row,setRow]=useState<Purchase|null>(null),[message,setMessage]=useState("Training TEST purchase is disabled until separately approved.");
 const request=useRef<string|null>(null),epoch=useRef(0),scope=`${campaign.access?.tenantId}/${campaign.id}/${campaign.access?.role}`,active=useRef(scope);
 if(active.current!==scope){active.current=scope;epoch.current++;}
 useEffect(()=>{request.current=null;setRow(null);setBusy(false);setMessage("Load saved training history before preparing a new reference.");return()=>{epoch.current++;};},[scope]);
 const [loaded,setLoaded]=useState(false);useEffect(()=>{setLoaded(false);},[scope]);
 if(campaign.access?.role!=="administrator")return null;
 async function run(op:"history"|"create"|"status"|"reconcile"){
  if(op==="create"&&(!request.current||!window.confirm(`Open a separate ${launchDollars(LAUNCH_OFFER.training.remote)} TEST remote-training checkout? No setup fee, travel or live payment is included.`)))return;
  const ticket=++epoch.current,live=()=>ticket===epoch.current&&active.current===scope;setBusy(true);
  try{const response=await fetch("/api/campaign-platform/training",{method:"POST",cache:"no-store",headers:{"content-type":"application/json"},body:JSON.stringify({op,ref:{tenantId:campaign.access!.tenantId,id:campaign.id},...(op==="history"?{}:{id:request.current}),...(op==="create"?{offer:"remote",confirmed:true}:{})})});
   const result=await response.json();if(!live())return;
   if(response.status===401||response.status===403){setRow(null);setLoaded(false);request.current=null;onDenied();return;}
   if(!response.ok)throw Error(result.error??"Training purchase is unconfirmed. Reconcile the original request.");
   const receipt=op==="history"?result.purchases?.[result.purchases.length-1]:result;
   if(op==="history")setLoaded(true);if(!receipt){setMessage("No saved training purchase. You may prepare a local review reference.");return;}
   request.current=receipt.id;setRow(receipt);setMessage(receipt.purchase==="paid-test-purchase"?"TEST purchase verified. Ready for Catapult operator review, not scheduled or delivered.":"Keep the original request. Verify payment after returning from Stripe; the return page does not prove payment.");
  }catch(e){if(live())setMessage((e as Error).message);}finally{if(live())setBusy(false);}
 }
 return <details className="mt-3 rounded border bg-white p-3 text-sm"><summary className="cursor-pointer font-semibold">Training purchase · TEST only</summary><div className="mt-3 space-y-3">
  <p>Two remote sessions: Making the Ask and What to Say When. {launchDollars(LAUNCH_OFFER.training.remote)} one time, purchased separately without another guided-setup fee.</p>
  <p>In-person training: {launchDollars(LAUNCH_OFFER.training.inPerson)} for a half day plus travel. Quote required. NOT CHARGED until the exact travel collection is accepted.</p>
  <button disabled={busy} onClick={()=>void run("history")}>Load saved training purchases</button>{" "}
  <button disabled={busy||!loaded||request.current!==null} onClick={()=>{request.current=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join("");setMessage("Local training reference prepared. No request sent. This exact reference requires separate approval.");}}>Prepare training review reference</button>
  {request.current&&<p>Training request reference: {request.current}</p>}
  <div className="flex flex-wrap gap-3"><button disabled={busy||!loaded||!request.current||row!==null} onClick={()=>void run("create")}>Create separate TEST training checkout</button>
  <button disabled={busy||!row} onClick={()=>void run("reconcile")}>Verify training payment</button></div>
  {row?.url&&<a href={row.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Open Stripe TEST training checkout</a>}
  <p role="status">{message}</p>{row?.handoff&&<p>Operator handoff: {row.handoff.training}. {row.handoff.delivery}. No email or calendar action has been sent.</p>}
 </div></details>;
}
