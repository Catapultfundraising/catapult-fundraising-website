"use client";
import { useMemo, useState } from "react";
import type { Donor } from "@/lib/demo-dashboard/data";
import type { PlanProps } from "./campaign-planning";
import { actionStatus, campaignKit, KIT_REVIEW_NOTICE, nextActionRows, recordKitVersion, restoreVersionCase, type NextAction } from "@/lib/campaign-platform/campaign-kit";
import { launchMoney } from "@/lib/campaign-platform/us-currency";
import { clientBrand } from "@/lib/campaign-platform/onboarding";
import { downloadTable } from "@/lib/demo-dashboard/export";
import { authorizeCampaignDownload } from "@/lib/campaign-platform/client-access";

const card = "rounded-xl border border-[rgb(var(--line))] bg-white p-5";
const input = "min-w-0 w-full rounded-md border border-[rgb(var(--line))] p-2 text-sm";
const button = "rounded-md border border-[rgb(var(--navy))] px-3 py-2 text-sm font-semibold disabled:opacity-40";
export function KitReviewNotice() { return <p role="note" className="my-3 text-xs leading-5 text-[rgb(var(--ink))]/70">{KIT_REVIEW_NOTICE}</p>; }
export function CampaignKitPanel({ donors, ...props }: PlanProps & { donors: Donor[] }) {
  const { info, goal, readOnly, onInfo } = props;
  const kit = useMemo(() => campaignKit(info, goal, donors), [info, goal, donors]);
  const [label, setLabel] = useState(""), [notice,setNotice] = useState(""), [busy,setBusy] = useState(false), [error,setError] = useState("");
  const updateActions = (actions: NextAction[]) => { if (!readOnly) onInfo({ ...info, kit: { actions, versions: kit.versions } }); };
  const updateAction = (id: string, patch: Partial<NextAction>) => updateActions(kit.actions.map(a => a.id === id ? { ...a, ...patch } : a));
  const packet = async (format: "pdf" | "docx") => {
    setBusy(true); setError("");
    try {
      const recheck = await authorizeCampaignDownload();
      const blob = format === "docx" ? await (await import("@/lib/campaign-platform/kit-word")).kitWordBlob(info, kit) : await (await import("@/lib/campaign-platform/kit-pdf")).kitPdfBlob(info, kit); await recheck();
      const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href=url; a.download=`${(info.orgName || "Campaign").replace(/[^A-Za-z0-9]+/g,"-")}-Board-Kit.${format}`; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch { setError("Could not prepare the packet or confirm current permission. Your campaign was not changed. Reload before retrying."); }
    finally { setBusy(false); }
  };
  const exportActions = async (format:"xlsx"|"pdf"|"docx") => {
    setBusy(true);setError("");
    try { await downloadTable({ title:"Next actions", subtitle:"Internal planning · Unassigned owners and unset dates are not inferred", brand:clientBrand(info,info.orgName||"Campaign"), cols:["Action","Owner","Due","Status","Notes"].map(label=>({label})), rows:nextActionRows(kit.actions) },format); }
    catch { setError("Could not confirm permission or prepare next actions. Reload before retrying."); }
    finally { setBusy(false); }
  };
  return <div className="space-y-6">
    <section className={card}><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-xl">Board campaign kit</h2><div className="flex flex-wrap gap-2"><button disabled={busy} className={button} onClick={()=>void packet("pdf")}>{busy?"Preparing…":"Download board PDF"}</button><button disabled={busy} className={button} onClick={()=>void packet("docx")}>Download board Word</button></div></div>
      <p className="mt-3 text-sm">One client-branded packet with your saved case, FAQ, authoritative gift chart, campaign progress, coverage and next actions. Internal planning copy; no donor or prospect roster is added. Review any names you enter in narrative or action notes before sharing.</p><KitReviewNotice />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[["Cash received",kit.progress.received],["Outstanding pledges",kit.progress.outstanding],["Total committed",kit.progress.committed],["Remaining to raise",kit.progress.remaining]].map(([l,v])=><div key={l} className="border-t py-3"><p className="text-xs">{l}</p><p className="font-display text-xl">{launchMoney(Number(v))}</p></div>)}</div>
      <p className="text-xs">Committed = cash received + outstanding pledges. Setup other secured funding is separate. Open asks are not money raised.</p>
      {error&&<p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    </section>
    <section className={card}><h3 className="font-display text-lg">Gift-level coverage</h3><p className="my-3 text-sm">Full-plan targets match Gift Chart + GC2P. Counts use the existing allocator, not a second chart or capacity formula. A person with an existing commitment and an additional ask can appear in both separate columns; do not add them as unique people.</p>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{["Gift level","Full-plan gifts","Full-plan prospects","Committed people","Open prospects"].map(h=><th className="border-b p-2 font-semibold" key={h}>{h}</th>)}</tr></thead><tbody>{kit.coverage.map((c,i)=><tr key={i}>{[c.row.level===null?`Under ${launchMoney(c.row.under??0)}`:launchMoney(c.row.level),c.row.gifts??"Many",c.row.prospects??"Not set",c.committed,c.open].map((v,j)=><td className="border-b p-2" key={j}>{v}</td>)}</tr>)}</tbody></table></div>
      <h4 className="mt-5 font-semibold">Remaining-slot coverage</h4>
      <p className="my-3 text-sm">Unfilled gifts = full-plan gifts less committed people at that assigned level (minimum zero). Remaining target = unfilled gifts × the row's prospect-to-gift ratio, rounded up. Subtract each open prospect once for the remaining gap, minimum zero. These are planning assumptions, not willingness or money raised.</p>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{["Gift level","Unfilled gifts","Prospects per gift","Remaining target","Open prospects","Remaining gap"].map(h=><th className="border-b p-2 font-semibold" key={h}>{h}</th>)}</tr></thead><tbody>{kit.coverage.map((c,i)=><tr key={i}>{[c.row.level===null?`Under ${launchMoney(c.row.under??0)}`:launchMoney(c.row.level),c.giftsRemaining??"Not set",c.ratio===null?"Not set":`${c.ratio}:1`,c.remainingTarget??"Not set",c.open,c.remainingGap??"Not set"].map((v,j)=><td className="border-b p-2" key={j}>{v}</td>)}</tr>)}</tbody></table></div>
      <p className="mt-3 text-xs">Smaller gifts have no fixed gift/prospect target and no invented numeric deficit. Full-plan chart rows are unchanged.</p>
    </section>
    <section className={card}><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-display text-lg">Next actions</h3><div className="flex flex-wrap gap-2"><button disabled={busy} className={button} onClick={()=>void exportActions("xlsx")}>Actions Excel</button><button disabled={busy} className={button} onClick={()=>void exportActions("pdf")}>Actions PDF</button><button disabled={busy} className={button} onClick={()=>void exportActions("docx")}>Actions Word</button></div></div>
      <p className="my-3 text-sm">Enter your team's next steps. No owner, deadline or commitment is inferred. These are planning assignments, not access permissions.</p>
      {kit.actions.length===0&&<p className="mb-3 text-sm">No next actions yet. Owners default to Unassigned; dates default to Not set.</p>}
      {kit.actions.map((a,i)=><fieldset key={a.id} disabled={readOnly} className="mb-4 grid min-w-0 gap-3 border-t pt-4 sm:grid-cols-2"><legend className="pt-3 text-sm font-semibold">Action {i+1}</legend>
        <label className="sm:col-span-2 text-sm">Action<input className={input} value={a.title} maxLength={240} onChange={e=>updateAction(a.id,{title:e.target.value})}/></label>
        <label className="text-sm">Owner<input placeholder="Unassigned" className={input} maxLength={160} value={a.owner} onChange={e=>updateAction(a.id,{owner:e.target.value})}/></label>
        <label className="text-sm">Due date (not set if blank)<input className={input} type="date" value={a.due} onChange={e=>updateAction(a.id,{due:e.target.value})}/></label>
        <label className="text-sm">Status<select className={input} value={a.status} onChange={e=>updateAction(a.id,{status:e.target.value as NextAction["status"]})}>{Object.entries(actionStatus).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label className="text-sm">Notes<textarea className={input} rows={2} maxLength={2000} value={a.notes} onChange={e=>updateAction(a.id,{notes:e.target.value})}/></label>
        <button className="text-left text-xs underline" onClick={()=>updateActions(kit.actions.filter(x=>x.id!==a.id))}>Remove action {i+1}</button>
      </fieldset>)}
      <button disabled={readOnly} className={button} onClick={()=>updateActions([...kit.actions,{id:crypto.randomUUID(),title:"",owner:"",due:"",status:"not_started",notes:""}])}>Add next action</button>
    </section>
    <section className={card}><h3 className="font-display text-lg">Reviewed facts and kit versions</h3>
      <p className="my-3 text-sm">Review changed facts and the goal, then record a version of the current case and FAQ. This does not certify legal approval, publish anything or replace manual narrative. To regenerate prose, use the explicit AI redraft on Case + FAQ after your facts save. Every recorded version retains its prior text.</p>
      {kit.staleCase&&<p className="my-3 text-sm text-amber-800">Case text is based on older source facts. Your edits have been preserved; review or explicitly redraft before sharing.</p>}
      {!kit.latest?<p className="text-sm">No reviewed version yet.</p>:<p className="text-sm">Latest: {kit.latest.label} · {kit.latest.at}</p>}
      {kit.changes.length>0?<div className="my-3 space-y-2">{kit.changes.map(c=><details className="break-words rounded border p-2 text-sm" key={c.field}><summary>{c.field} changed</summary><p className="mt-2 whitespace-pre-wrap"><b>Before:</b> {c.before}</p><p className="mt-2 whitespace-pre-wrap"><b>Now:</b> {c.after}</p></details>)}</div>:kit.latest&&<p className="my-3 text-sm">No goal or fact changes since the last recorded version.</p>}
      <label className="mt-3 block text-sm">Review/version label<input disabled={readOnly} className={input} maxLength={160} placeholder="e.g. Board review, revised goal" value={label} onChange={e=>setLabel(e.target.value)}/></label>
      <button className={`${button} mt-3`} disabled={readOnly} onClick={()=>{onInfo(recordKitVersion(info,goal,label,crypto.randomUUID(),new Date().toISOString()));setLabel("");setNotice("Reviewed kit version added. Check the account save status above before leaving.");}}>Record review and kit version</button>
      {notice&&<p role="status" className="mt-3 text-sm">{notice}</p>}
      <div className="mt-4 space-y-3">{kit.versions.slice().reverse().map(v=><details key={v.id} className="rounded border p-3"><summary className="cursor-pointer text-sm">{v.label} · {v.at}</summary><p className="my-2 text-sm">Goal at review: {launchMoney(v.source.goal)}. Current goal and money will not be restored.</p>{v.caseDoc.sections.map((s,i)=><div key={i} className="my-3 text-sm"><b>{s.heading}</b>{s.paras.map((p,j)=><p key={j} className="my-2">{p}</p>)}</div>)}<button disabled={readOnly} className={button} onClick={()=>{if(window.confirm("Restore this version's case text only? Current facts, goal and money stay unchanged. Record the current version first if you want to retain its text.")){onInfo(restoreVersionCase(recordKitVersion(info,goal,"Before restoring earlier case text",crypto.randomUUID(),new Date().toISOString()),v));setNotice("Prior case text restored; current text was retained in a new version. Check save status.");}}}>Restore this case text only</button></details>)}</div>
    </section>
  </div>;
}
