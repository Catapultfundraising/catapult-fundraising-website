"use client";
import { authorizeCampaignDownload } from "@/lib/campaign-platform/client-access";
import { useState } from "react";
import type { TenantRecord } from "@/lib/campaign-platform/tenant";
import { withInfo, type CampaignInfo } from "@/lib/campaign-platform/campaign-info";
import { setupOf, essentialGaps, setupChecklist, safeLogo, safeWebUrl, safeColor, fundingSummary, MAX_ATTACHMENT_BYTES, clientBrand, setupGiftChartRows, parseNamingInventory, type SetupAttachment } from "@/lib/campaign-platform/onboarding";
import { downloadTable } from "@/lib/demo-dashboard/export";
const steps = ["Organization", "Campaign", "Case for support", "Budget & plans", "Naming & recognition", "People & approvals", "Review"];
const input = "mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm";
const button = "rounded-md bg-[#0E1E31] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40";
function fileData(f: File): Promise<string> { return new Promise((ok,no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error("Could not read this file")); r.readAsDataURL(f); }); }
async function logoData(f: File): Promise<string> {
 if (!["image/png", "image/jpeg"].includes(f.type) || f.size > 2_000_000) throw new Error("Choose a PNG or JPG logo up to 2MB.");
 const img = new Image(); const url = URL.createObjectURL(f);
 try { await new Promise<void>((ok,no) => { img.onload = () => ok(); img.onerror = () => no(new Error("This logo could not be opened")); img.src = url; }); const scale = Math.min(1,600/img.width,300/img.height), canvas = document.createElement("canvas"); canvas.width = Math.max(1,Math.round(img.width*scale)); canvas.height = Math.max(1,Math.round(img.height*scale)); canvas.getContext("2d")!.drawImage(img,0,0,canvas.width,canvas.height); const data = canvas.toDataURL("image/png"); if (!safeLogo(data)) throw new Error("Logo is too complex. Try a simpler or smaller PNG/JPG."); return data; } finally { URL.revokeObjectURL(url); }
}
export function CampaignOnboarding({ tenant, onChange, onClose, saveStatus, onRetry, donorUpload }: { tenant: TenantRecord; onChange: (t: TenantRecord) => void; onClose: () => void; saveStatus: string; onRetry: () => void; donorUpload?: React.ReactNode }) {
 const info = withInfo({ orgName: tenant.name, ...tenant.info }), setup = setupOf(info), v = setup.values;
 const [err,setErr] = useState(""); const [busy,setBusy] = useState(false);
 const step = Math.max(0,Math.min(6,setup.step));
 const setInfo = (i: CampaignInfo) => onChange({ ...tenant, name: i.orgName || tenant.name, info: i });
 const patch = (x: Partial<typeof setup>, i = info) => setInfo({ ...i, setup: { ...setup, ...x } });
 const value = (key: string, val: string, mapped?: keyof CampaignInfo) => {
  let next = mapped ? { ...info, [mapped]: val } : info;
  if (key === "budget" || key === "naming") { const rows=val.split("\n").map(l=>l.split("|").map(x=>x.trim())).filter(p=>p[0]&&p[1]&&Number.isFinite(Number(p[1].replace(/[$,]/g,"")))&&Number(p[1].replace(/[$,]/g,""))>=0); next=key==="budget" ? {...next,budget:rows.map(p=>({label:p[0],amount:Number(p[1].replace(/[$,]/g,""))}))} : {...next,naming:parseNamingInventory(val)}; }
  patch({ values: { ...v, [key]: val } }, next);
 };
 const field = (key: string, label: string, options: { core?: keyof CampaignInfo; area?: boolean; type?: string; choices?: string[]; required?: boolean; hint?: string } = {}) => {
  const val = options.core ? String(info[options.core] ?? "") : v[key] ?? (key === "primary" ? "#0E1E31" : key === "accent" ? "#B28C46" : key === "budget" ? info.budget.map(b=>`${b.label} | ${b.amount}`).join("\n") : key === "naming" ? info.naming.map(n=>`${n.name} | ${n.amount} | ${n.status ?? "available"}`).join("\n") : "");
  return <label key={key} className={options.area ? "block sm:col-span-2" : "block"}><span className="text-sm font-semibold">{label}{options.required ? " *" : ""}</span>{options.choices ? <select className={input} value={val} onChange={e => value(key,e.target.value,options.core)}><option value="">Choose / skip for now</option>{options.choices.map(x => <option key={x} value={x}>{x}</option>)}</select> : options.area ? <textarea className={input} rows={3} maxLength={15000} value={val} onChange={e => value(key,e.target.value,options.core)} /> : <input className={input} type={options.type ?? "text"} maxLength={1000} value={val} onChange={e => value(key,e.target.value,options.core)} />}{options.hint && <span className="mt-1 block text-xs text-gray-600">{options.hint}</span>}</label>;
 };
 const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: /^[A-Z]{3}$/.test(v.currency ?? "") ? v.currency : "USD", maximumFractionDigits: 0 });
 const funding = fundingSummary(tenant), gaps = essentialGaps(info,tenant.goal);
 const urlErrors = ["website","campaignUrl","givingUrl"].filter(k => v[k] && !safeWebUrl(v[k]));
 const files = setup.attachments;
 async function upload(list: File[]) { setBusy(true); setErr(""); try {
  const add: SetupAttachment[] = []; for (const f of list) {
   if (!/\.(pdf|png|jpe?g|docx|xlsx|csv|txt|md)$/i.test(f.name)) throw new Error("Use PDF, PNG, JPG, DOCX, XLSX, CSV, TXT or MD.");
   if (f.size > 1_000_000 || files.reduce((s,f) => s+f.size,0)+add.reduce((s,f) => s+f.size,0)+f.size > MAX_ATTACHMENT_BYTES || files.length+add.length >= 12) throw new Error("Use files up to 1MB each, 2MB combined, maximum 12. Compress large plans before uploading.");
   add.push({ id: crypto.randomUUID(), name: f.name, type: f.type || "application/octet-stream", size: f.size, data: await fileData(f), category: steps[step], visibility: "internal" });
  } patch({ attachments: [...files,...add] });
 } catch(e) { setErr((e as Error).message); } finally { setBusy(false); } }
 const attachments = <section className="mt-5 space-y-3 border-t pt-4"><h3 className="font-semibold">Supporting files</h3><p className="text-xs text-gray-600">Case, feasibility findings, naming inventory, building plans or schematics. Files are private to this campaign. Donor-facing approval is a label for your team only: nothing is published or added to a case automatically. Up to 1MB/file, 2MB combined; PDF, images, Office or text.</p><input aria-label="Upload supporting files" type="file" disabled={busy} multiple accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx,.csv,.txt,.md" onChange={e => { void upload(Array.from(e.target.files ?? [])); e.target.value=""; }} />{files.map(f => <div key={f.id} className="flex flex-wrap items-center gap-3 border-b pb-2 text-sm"><a download={f.name} href={f.data} onClick={async e=>{e.preventDefault();try{const check=await authorizeCampaignDownload();await check();const a=document.createElement("a");a.href=f.data;a.download=f.name;a.click();}catch{setErr("Could not confirm campaign access. Reload before downloading.");}}} className="underline break-all">{f.name}</a><span className="text-xs text-gray-500">{f.category} · {Math.ceil(f.size/1000)}KB</span><select aria-label={`Visibility for ${f.name}`} className="border p-1" value={f.visibility} onChange={e => patch({ attachments: files.map(x => x.id === f.id ? { ...x, visibility: e.target.value as SetupAttachment["visibility"] } : x) })}><option value="internal">Internal only</option><option value="approved">Approved donor-facing</option></select><button className="underline" onClick={() => patch({ attachments: files.filter(x => x.id !== f.id) })}>Remove</button></div>)}</section>;
 return <section aria-label="Campaign setup" className="bg-white p-4 sm:p-6 space-y-5 shadow-sm">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm text-gray-600">Campaign setup · {step+1} of 7</p><h2 className="font-display text-2xl">{steps[step]}</h2></div><button className="text-sm underline" onClick={onClose}>Save and return to dashboard</button></div>
  <p className="text-sm text-gray-600">Start with the essentials (*). Everything else can wait. Changes save as you go and remain editable. Nothing publishes automatically. Enter only information approved for donor drafts in the case fields.</p>
  <nav aria-label="Setup steps" className="flex flex-wrap gap-2">{steps.map((s,n) => <button key={s} aria-current={step === n ? "step" : undefined} className={`px-3 py-2 text-sm ${step===n ? "bg-[#0E1E31] text-white" : "bg-[#F5F2EC]"}`} disabled={busy} onClick={() => patch({step:n})}>{n+1}. {s}</button>)}</nav>
  <p role="status" className="text-sm bg-[#F5F2EC] p-3">{saveStatus || "Changes are kept in this browser. Sign in to save to your account."} <button className="underline" onClick={onRetry}>Save now / retry</button></p>
  <fieldset disabled={busy} className="min-w-0"><legend className="sr-only">{steps[step]}</legend><div className="grid gap-4 sm:grid-cols-2">
  {step===0 && <>
   {field("orgName","Organization name",{core:"orgName",required:true})}{field("website","Organization website URL",{type:"url"})}
   {field("contactName","Campaign contact",{core:"contactName",required:true})}{field("contactEmail","Campaign contact email",{core:"contactEmail",type:"email",required:true})}
   {field("primary","Primary brand color",{type:"color"})}{field("accent","Accent brand color",{type:"color"})}
   <div className="sm:col-span-2 space-y-2"><label className="block text-sm font-semibold">Client logo (PNG/JPG)<input className="block mt-2" type="file" accept="image/png,image/jpeg" onChange={async e => { const f=e.target.files?.[0]; e.target.value=""; if(!f)return; setBusy(true);setErr(""); try { patch({logo:await logoData(f)}); }catch(x){setErr((x as Error).message);}finally{setBusy(false);} }} /></label>{safeLogo(setup.logo) && <><img src={setup.logo} alt={`${info.orgName} logo`} className="max-h-20 max-w-[240px] object-contain" /><button className="underline text-sm" onClick={() => patch({logo:undefined})}>Remove logo</button></>}</div>
  </>}
  {step===1 && <>
   {field("projectName","Campaign name",{core:"projectName",required:true})}
   <label className="text-sm font-semibold">Campaign goal *<input className={input} type="number" min={100000} max={500000000} value={tenant.goal || ""} onChange={e => onChange({...tenant,goal:Number(e.target.value)})}/><span className="block text-xs font-normal text-gray-600">100,000–500,000,000 in your reporting currency</span></label>
   {field("goalStatus","Goal status",{required:true,choices:["preliminary","approved"]})}{field("phase","Campaign phase",{required:true,choices:["planning","feasibility","quiet","public"]})}
   {field("campaignType","Campaign type",{hint:"Building, endowment, program, comprehensive, or your own description"})}{field("timeline","Timeline / milestones",{core:"timeline"})}
   {field("location","Campaign location",{core:"location"})}{field("campaignUrl","Existing campaign URL",{type:"url"})}{field("givingUrl","Existing giving-page URL",{type:"url",hint:"Link only. Never enter payment card or banking data."})}{field("pledgeContact","Pledge inquiry contact")}
   {field("project","What will the campaign fund?",{core:"project",area:true})}
  </>}
  {step===2 && <>
   {field("mission","Organization mission",{core:"mission",area:true})}{field("story","Organization story",{core:"story",area:true})}{field("need","What need does this campaign address?",{core:"need",area:true})}{field("beneficiaries","Who benefits, and how?",{area:true})}{field("whyNow","Why is now the right time?",{area:true})}
   <label className="text-sm font-semibold sm:col-span-2">Measurable outcomes (one per line)<textarea className={input} rows={3} value={v.outcomes ?? info.impact.join("\n")} onChange={e => patch({values:{...v,outcomes:e.target.value}},{...info,impact:e.target.value.split("\n").filter(Boolean)})}/></label>
   {field("consequence","What happens if the campaign is not funded?",{area:true})}
  </>}
  {step===3 && <>
   {field("budget","Budget breakdown / total cost",{area:true,hint:"One item per line: Description | amount (numbers only). Valid amounts also populate your donor-facing budget; keep internal assumptions in phases or supporting files."})}{field("phases","Construction or program phases",{area:true})}
   {field("fundingSource","Source for setup funding review",{choices:["ledger","setup"],hint:"Ledger uses imported/manual gifts once. Setup uses the three figures below instead, never adds them to imported gifts or changes the dashboard."})}
   {field("cash","Cash already received (setup only)",{type:"number"})}{field("pledges","Outstanding pledges (setup only)",{type:"number"})}{field("otherFunding","Other secured funding NOT in the donor ledger",{type:"number",hint:"For example reserves or grants not already counted above. Never repeat donor gifts."})}
   <p className="text-sm sm:col-span-2 bg-[#F5F2EC] p-3">Planning review: cash {money(funding.cash)} + outstanding pledges {money(funding.outstanding)} + other secured {money(funding.other)} = {money(funding.total)} total secured. Remaining goal gap: {money(funding.gap)}. Not a cash-raised figure; does not alter the donor dashboard.</p>
  </>}
  {step===4 && <>
   {field("naming","Naming inventory, amounts and availability",{area:true,hint:"One opportunity per line: name | amount | available/reserved/committed. Only available entries appear as current opportunities in donor drafts. Blank or unknown statuses require review. Or upload your inventory below."})}{field("recognition","Recognition policy and approval process",{area:true})}
   <label className="text-sm font-semibold">Pledge payment period (years)<input className={input} type="number" min={1} max={10} value={info.pledgeYears} onChange={e => setInfo({...info,pledgeYears:Math.max(1,Math.min(10,Number(e.target.value)||1))})}/></label>
   {field("restrictions","Gift restrictions / terms",{area:true})}{field("publication","Anonymity and permission to publish names / amounts",{area:true,hint:"Record your policy. Default: no permission inferred. Donor names and notes never go into the public campaign page."})}
  </>}
  {step===5 && <>
   {field("team","Internal leadership, board and solicitor roles",{area:true,hint:"Planning-only. Does not grant login access or add these people to the public campaign page."})}{field("approvals","Who approves case, budget, recognition and other materials?",{area:true})}{field("studyFindings","Feasibility / donor assessment findings",{area:true})}
   {field("fiscalYear","Fiscal year / year-end")}{field("currency","Reporting currency (3-letter ISO code)",{hint:"For example USD, CAD or GBP. Used on downloaded table reports, not a currency conversion; Studio planning guidance currently uses dollar notation."})}{field("reportingContact","Reporting contact and email")}
  </>}
  {step===6 && <div className="sm:col-span-2 space-y-5">
   <div className="border-b-4 p-5" style={{borderColor:safeColor(v.accent,"#B28C46")}}>{safeLogo(setup.logo)&&<img src={setup.logo} alt="Your client logo" className="mb-4 max-h-20 max-w-[240px] object-contain"/>}<h3 className="text-xl font-semibold" style={{color:safeColor(v.primary)}}>{info.orgName}</h3><p>{info.projectName || "Campaign name not entered"} · {money(tenant.goal)} · {v.goalStatus || "Goal status needed"}</p><p className="text-sm text-gray-600">{v.phase || "Phase not entered"} · {info.timeline || "Timeline not entered"} · {info.contactName} {info.contactEmail}</p></div>
   <div><h3 className="font-semibold">Completion checklist</h3><ul className="mt-2 text-sm space-y-1">{setupChecklist(info).map(x=><li key={x.label}>{x.done?"✓":"○"} {x.label}{!x.done&&" — optional, return later"}</li>)}</ul></div>
   {gaps.length>0&&<p className="text-sm text-amber-800">Essentials still needed: {gaps.join(", ")}</p>}
   {urlErrors.length>0&&<p role="alert" className="text-red-700 text-sm">Correct or clear these URLs: {urlErrors.join(", ")}. Use http:// or https://.</p>}
   <div><h3 className="font-semibold">Sample branded gift chart</h3><p className="text-sm text-gray-600 mb-3">Uses your current goal. The same branding applies to reports and Gift Chart to Prospects. Attribution stays on every printed page.</p><div className="flex gap-2">{(["pdf","xlsx"] as const).map(format=><button key={format} className={button} onClick={async()=>{setBusy(true);setErr("");try{await downloadTable({brand:clientBrand(info,tenant.name),suggestedGiftChart:{goal:tenant.goal,rows:setupGiftChartRows(tenant.goal)},title:"Suggested Gift Chart",cols:[{label:"Gifts"},{label:"Gift level",money:true},{label:"Value",money:true},{label:"Cumulative",money:true},{label:"Prospects"},{label:"Giving tier"}],rows:setupGiftChartRows(tenant.goal).map(r=>[r.gifts??"Many",r.level??`Under ${money(r.under??0)}`,r.value,r.cumulative,r.prospects??"Many",r.tier==="leadership"?"Leadership gifts":r.tier==="major"?"Major gifts":r.tier==="base"?"Broad base":"Many smaller gifts"])},format);}catch{setErr("Could not prepare this download. Please try again.");}finally{setBusy(false);}}}>Download sample {format.toUpperCase()}</button>)}</div></div>
   {v.currency&&!/^[A-Z]{3}$/.test(v.currency)&&<p role="alert" className="text-red-700 text-sm">Enter a three-letter uppercase currency code, or clear the field to use USD.</p>}
   <p className="text-sm">{files.length} supporting files retained privately. Approval labels do not publish files. Review all donor materials before sharing.</p>
  </div>}
  </div>{[2,3,4,5].includes(step)&&attachments}{step===5&&donorUpload}</fieldset>
  {err&&<p role="alert" className="text-red-700 text-sm">{err}</p>}
  <div className="flex flex-wrap justify-between gap-3 border-t pt-4"><button className="underline text-sm disabled:opacity-40" disabled={step===0||busy} onClick={()=>patch({step:step-1})}>Back</button>{step<6 ? <button className={button} disabled={busy} onClick={()=>patch({step:step+1})}>Save & next{step>1?" / skip for now":""}</button> : <button className={button} disabled={busy||!!gaps.length||!!urlErrors.length||!!(v.currency&&!/^[A-Z]{3}$/.test(v.currency))} onClick={()=>{patch({completed:true});onClose();}}>Finish setup</button>}</div>
 </section>;
}
