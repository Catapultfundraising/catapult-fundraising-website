"use client";
import { useState } from "react";
import type { TenantRecord } from "@/lib/campaign-platform/tenant";
import { IDENTITY_FIELDS, correctIdentity, type ProfileDifference } from "@/lib/campaign-platform/import-data";
import { formatDollars } from "@/lib/gift-chart";
import { authorizeCampaignDownload } from "@/lib/campaign-platform/client-access";

export function CampaignProfileReview({ differences, confirmed, onConfirm }: {
  differences: ProfileDifference[]; confirmed: boolean; onConfirm: (value:boolean)=>void;
}) {
  if (!differences.length) return null;
  return <section className="space-y-2 rounded border p-3">
    <h3 className="font-semibold">Review imported profile / annual history differences</h3>
    <p>These are not gift transactions. Manual identity corrections and manual people remain protected. Correct the file if any proposed fact is wrong; cancel leaves saved facts unchanged.</p>
    <div className="max-h-64 space-y-2 overflow-auto">{differences.map((d,i)=><div key={i} className="break-words border-t pt-2"><strong>{d.person} · {d.field}</strong><p>Saved: {d.saved || "(not set)"}</p><p>File: {d.incoming}</p><p>{d.protected?"Protected manual value stays.":"File value will update the imported fact."}</p></div>)}</div>
    <label className="flex gap-2"><input type="checkbox" checked={confirmed} onChange={e=>onConfirm(e.target.checked)} /> I reviewed these exact profile and history differences.</label>
  </section>;
}

/** Keyed by the host's full account/campaign/role scope. All mutations use its
 * existing save/access guard; raw source never enters the public page/CAT. */
export function CampaignImportData({ campaign, onChange, readOnly, saving = false }: {
  campaign: TenantRecord; onChange: (t: TenantRecord) => void; readOnly: boolean; saving?:boolean;
}) {
  const [person, setPerson] = useState(""), [message, setMessage] = useState("");
  const c = campaign.constituents?.find(c => c.cptid === Number(person));
  const fingerprint = c ? JSON.stringify([c.recordKey,c.profile,c.state]) : "";
  return <details className="mx-auto max-w-7xl px-6 py-3 text-sm">
    <summary className="cursor-pointer font-semibold">Constituent source & identity</summary>
    <section className="mt-3 space-y-3 rounded-lg border bg-white p-4">
      <p>Original imported files and mapped profile facts stay private to authorized campaign members. Annual history is not extra campaign money. Identity corrections do not rename the person, change gifts or approve screening. Any changed reviewed identity must be checked again.</p>
      <label className="block">Review person <select className="max-w-full rounded border p-2" value={person} onChange={e => {setPerson(e.target.value);setMessage("");}}><option value="">Choose a person</option>{campaign.constituents?.map(c => <option key={c.cptid} value={c.cptid}>{c.name}</option>)}</select></label>
      {c && <div key={`${c.cptid}:${fingerprint}`} className="space-y-3">
        <h3 className="font-semibold">{c.name} · ID {c.cptid}</h3>
        {!!c.annualGiving?.length && <table className="w-full text-left"><caption className="text-left font-semibold">Annual giving history (not campaign commitments)</caption><thead><tr><th>Fiscal year</th><th>Amount</th></tr></thead><tbody>{c.annualGiving.map(h => <tr key={h.fiscalYear}><td>{h.fiscalYear}</td><td>{formatDollars(h.amount)}</td></tr>)}</tbody></table>}
        <details><summary className="cursor-pointer underline">All mapped profile facts</summary><dl className="mt-2 grid gap-2 sm:grid-cols-2">{Object.entries(c.profile ?? {}).map(([key,value]) => <div key={key} className="min-w-0 break-words"><dt className="font-semibold">{key}</dt><dd className="whitespace-pre-wrap">{value}</dd></div>)}</dl></details>
        {!readOnly && <form className="space-y-3" onSubmit={e => {
          e.preventDefault(); if(saving)return; const data = new FormData(e.currentTarget);
          try { const values = Object.fromEntries(IDENTITY_FIELDS.map(([k])=>[k,String(data.get(k) ?? "")]));onChange(correctIdentity(campaign,c.cptid!,fingerprint,values));setMessage("Identity edit submitted. Confirm the campaign save status above before leaving; validation or access errors mean it was not saved."); }
          catch(error) {setMessage((error as Error).message);}
        }}>
          <p>Supply missing identity accurately. No name splitting or address inference. Corrections are manual overlays and later files cannot replace them. Empty fields explicitly clear that effective identity value; original files remain retained.</p>
          <div className="grid gap-3 sm:grid-cols-2">{IDENTITY_FIELDS.map(([key,label,max]) => <label key={key}>{label}<input name={key} maxLength={max} defaultValue={key==="state"?c.state:c.profile?.[key] ?? ""} className="mt-1 block w-full min-w-0 rounded border p-2" /></label>)}</div>
          <button disabled={saving} className="rounded bg-[rgb(var(--navy))] px-4 py-2 text-white disabled:opacity-40">Save reviewed identity corrections</button>
          {saving&&<p role="status">Wait for the current account save to finish before saving identity corrections.</p>}
        </form>}
      </div>}
      {message && <p role="status">{message}</p>}
      <details><summary className="cursor-pointer underline">Original source files ({campaign.sourceImports?.length ?? 0})</summary>
        {!campaign.sourceImports?.length && <p>Original files were not retained by older imports. Re-upload the original file for a source-preserving refresh.</p>}
        {campaign.sourceImports?.map((source,index)=><div key={index} className="mt-2"><button className="underline" onClick={async () => {
          try { const recheck=await authorizeCampaignDownload(); const blob=new Blob([source.raw],{type:"text/csv;charset=utf-8"});await recheck();const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`original-campaign-source-${index+1}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000); }
          catch {setMessage("Source download blocked: campaign access could not be confirmed.");}
        }}>Download original source {index+1}</button><span> · {source.headers.length} columns, including unmapped pertinent fields</span></div>)}
      </details>
    </section>
  </details>;
}
