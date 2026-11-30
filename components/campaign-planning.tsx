"use client";
import { launchMoneyText } from "@/lib/campaign-platform/us-currency";
// Campaign planning kit panels for the client dashboard: campaign info, case + FAQ, survey call, website.
import { NarrativeEditor, WebsitePhotos } from "@/components/campaign-narrative-editor";
import { authorizeCampaignDownload } from "@/lib/campaign-platform/client-access";
import { POWERED_BY, clientBrand, safeLogo, parseNamingInventory } from "@/lib/campaign-platform/onboarding";
import { logoDimensions } from "@/lib/demo-dashboard/export";
import { useMemo, useState } from "react";
import { buildGiftChart } from "@/lib/gift-chart";
import { campaignKit, KIT_REVIEW_NOTICE } from "@/lib/campaign-platform/campaign-kit";
import type { Donor } from "@/lib/demo-dashboard/data";
import { type CampaignInfo, type Faq, type SurveyQuestion, generateCase, generateFaq, missing, suggestFacts, surveyScript, tally, usd, websiteHtml } from "@/lib/campaign-platform/campaign-info";

export type PlanProps = { donors?: Donor[]; campaignId?: string; ownerTenant?: string; readOnly?: boolean; info: CampaignInfo; goal: number; raised: number; onInfo: (i: CampaignInfo) => void; onGoal: (g: number) => void };

const card = "rounded-xl border border-[rgb(var(--line))] bg-white p-5";
const inp = "w-full rounded-md border border-[rgb(var(--line))] px-2 py-1.5 text-sm";
const btn = "rounded-md border border-[rgb(var(--navy))] bg-[rgb(var(--navy))] px-3 py-1.5 text-sm font-semibold text-white";
const btn2 = "rounded-md border border-[rgb(var(--line))] bg-white px-3 py-1.5 text-sm font-semibold text-[rgb(var(--navy))] hover:border-[rgb(var(--brass))]";
const lab = "mb-1 block text-xs font-semibold uppercase tracking-wider text-[rgb(var(--ink))]/55";

async function save(name: string, blob: Blob | Promise<Blob>) { try{const recheck=await authorizeCampaignDownload();const ready=await blob;await recheck();blob=ready;}catch{window.alert("Download blocked: could not confirm campaign permission. Reload before retrying.");return;} const u = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }
const fname = (s: string) => s.replace(/[^A-Za-z0-9]+/g, " ").trim().replace(/ /g, "-") || "Campaign";

async function readDoc(f: File): Promise<string> {
  if (/\.(txt|md|csv)$/i.test(f.name)) return f.text();
  if (/\.docx$/i.test(f.name)) {
    const JSZip = (await import("jszip")).default; const z = await JSZip.loadAsync(await f.arrayBuffer());
    const xml = await z.file("word/document.xml")!.async("string");
    return xml.replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  }
  throw new Error("Use a .docx, .txt or .md file, or paste the text.");
}

export function CampaignInfoPanel({ readOnly = false, info, goal, onInfo, onGoal }: PlanProps) {
  const [err, setErr] = useState(""); const [paste, setPaste] = useState("");
  const set = <K extends keyof CampaignInfo>(k: K, v: CampaignInfo[K]) => onInfo({ ...info, [k]: v });
  const sugg = useMemo(() => suggestFacts(info.docs, info.facts), [info.docs, info.facts]);
  const gaps = missing(info);
  const T = (k: "orgName" | "location" | "founded" | "projectName" | "timeline" | "contactName" | "contactEmail", l: string) => (<label className="block"><span className={lab}>{l}</span><input disabled={readOnly} className={inp} value={info[k]} onChange={(e) => set(k, e.target.value)} /></label>);
  const A = (k: "mission" | "story" | "need" | "project", l: string, rows = 3) => (<label className="block"><span className={lab}>{l}</span><textarea disabled={readOnly} className={inp} rows={rows} value={info[k]} onChange={(e) => set(k, e.target.value)} /></label>);
  return (
    <div className="space-y-6">
      <section className={card}>
        <h2 className="text-lg font-semibold text-[rgb(var(--navy))]">Campaign information</h2>
        <p className="mb-4 text-sm text-[rgb(var(--ink))]/65">Enter what you want donors to read. The case, FAQ, survey and website are built only from this page, and anything missing is flagged for you. Nothing here is shared until you download or publish it.</p>
        {gaps.length > 0 && <p className="mb-4 rounded-md bg-[rgb(var(--brass))]/10 px-3 py-2 text-sm">Still needed: {gaps.join(", ")}.</p>}
        <div className="grid gap-4 md:grid-cols-2">
          {T("orgName", "Organization name")}{T("location", "City and state")}
          <label className="block"><span className={lab}>Campaign goal ($)</span><input disabled={readOnly} className={inp} inputMode="numeric" value={goal || ""} onChange={(e) => onGoal(Math.max(0, Number(e.target.value.replace(/[^0-9]/g, "")) || 0))} /></label>
          {T("projectName", "Campaign or project name")}{T("founded", "Founded")}{T("timeline", "Timeline")}{T("contactName", "Campaign contact")}{T("contactEmail", "Contact email")}
          <label className="block"><span className={lab}>Pledge payment years</span><input disabled={readOnly} className={inp} type="number" min={1} max={10} value={info.pledgeYears} onChange={(e) => set("pledgeYears", Math.min(10, Math.max(1, Number(e.target.value) || 1)))} /></label>
        </div>
        <div className="mt-4 grid gap-4">
          {A("mission", "Mission", 2)}{A("story", "Organization story: who you serve, how long, how many")}{A("need", "The need: what problem this campaign answers")}{A("project", "What the campaign will build or fund")}
          <label className="block"><span className={lab}>Results or impact, one per line (with numbers and year)</span><textarea disabled={readOnly} className={inp} rows={3} value={info.impact.join("\n")} onChange={(e) => set("impact", e.target.value.split("\n").filter((x) => x.trim()))} /></label>
          <label className="block"><span className={lab}>Budget, one per line as: Item | amount</span><textarea disabled={readOnly} className={inp} rows={3} placeholder="Construction | 3000000" value={info.budget.map((b) => `${b.label} | ${b.amount}`).join("\n")} onChange={(e) => set("budget", e.target.value.split("\n").map((l) => l.split("|")).filter((p) => p[0]?.trim() && Number(p[1]?.replace(/[^0-9.]/g, ""))).map((p) => ({ label: p[0].trim(), amount: Number(p[1].replace(/[^0-9.]/g, "")) })))} /></label>
          <label className="block"><span className={lab}>Leadership, one per line as: Name | Role | Short bio</span><textarea disabled={readOnly} className={inp} rows={3} value={info.leadership.map((l) => `${l.name} | ${l.role} | ${l.bio}`).join("\n")} onChange={(e) => set("leadership", e.target.value.split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((p) => p[0]).map((p) => ({ name: p[0], role: p[1] ?? "", bio: p.slice(2).join(" | ") })))} /></label>
          <label className="block"><span className={lab}>Naming opportunities, one per line as: Name | amount | available/reserved/committed</span><textarea disabled={readOnly} className={inp} rows={3} value={info.naming.map((n) => `${n.name} | ${n.amount} | ${n.status ?? "available"}`).join("\n")} onChange={(e) => set("naming", parseNamingInventory(e.target.value))} /></label>
        </div>
      </section>
      <section className={card}>
        <h2 className="text-lg font-semibold text-[rgb(var(--navy))]">Upload campaign documents</h2>
        <p className="mb-3 text-sm text-[rgb(var(--ink))]/65">Add a plan, brochure, board memo or past case (.docx, .txt or .md), or paste text. We pull out sentences with numbers so you can approve the ones that are accurate. Only approved facts appear in your case.</p>
        <input disabled={readOnly} type="file" accept=".docx,.txt,.md" multiple onChange={async (e) => { setErr(""); const add: CampaignInfo["docs"] = []; for (const f of Array.from(e.target.files ?? [])) { try { add.push({ name: f.name, text: await readDoc(f) }); } catch (x) { setErr((x as Error).message); } } if (add.length) onInfo({ ...info, docs: [...info.docs, ...add] }); e.target.value = ""; }} />
        <div className="mt-3 flex gap-2"><textarea disabled={readOnly} className={inp} rows={2} placeholder="Or paste text here" value={paste} onChange={(e) => setPaste(e.target.value)} /><button type="button" className={btn2} disabled={readOnly || !paste.trim()} onClick={() => { onInfo({ ...info, docs: [...info.docs, { name: "Pasted text", text: paste }] }); setPaste(""); }}>Add</button></div>
        {err && <p role="alert" className="mt-2 text-sm text-red-700">{err}</p>}
        {info.docs.length > 0 && <ul className="mt-3 text-sm">{info.docs.map((d, n) => <li key={n} className="flex justify-between border-b py-1"><span>{d.name}</span><button disabled={readOnly} type="button" className="text-xs underline" onClick={() => onInfo({ ...info, docs: info.docs.filter((_, j) => j !== n) })}>Remove</button></li>)}</ul>}
        {sugg.length > 0 && <div className="mt-4"><p className={lab}>Facts found in your documents. Approve the accurate ones.</p><ul className="space-y-1">{sugg.map((s, n) => <li key={n} className="flex items-start gap-2 rounded border border-[rgb(var(--line))] p-2 text-sm"><span className="flex-1">{s.text}<span className="block text-xs text-[rgb(var(--ink))]/50">{s.doc}</span></span><button disabled={readOnly} type="button" className={btn2} onClick={() => set("facts", [...info.facts, s.text])}>Approve</button></li>)}</ul></div>}
        {info.facts.length > 0 && <div className="mt-4"><p className={lab}>Approved facts</p><ul className="text-sm">{info.facts.map((f, n) => <li key={n} className="flex justify-between gap-2 border-b py-1"><span>{f}</span><button disabled={readOnly} type="button" className="text-xs underline" onClick={() => set("facts", info.facts.filter((_, j) => j !== n))}>Remove</button></li>)}</ul></div>}
      </section>
    </div>
  );
}

export async function wordBlob(title: string, blocks: { h?: string; p: string[] }[], info?: CampaignInfo) {
  const d = await import("docx");
  const brand = clientBrand(info, info?.orgName || "Campaign"), primary = brand.primary.slice(1), accent = brand.accent.slice(1);
  const kids: InstanceType<typeof d.Paragraph>[] = [new d.Paragraph({ heading: d.HeadingLevel.TITLE, keepNext: true, spacing: { before: 120, after: 200, line: 276, lineRule: d.LineRuleType.AUTO }, children: [new d.TextRun({ text: launchMoneyText(title), font: "Fraunces", color: primary })] })];
  kids.push(new d.Paragraph({ spacing: { after: 240, line: 240, lineRule: d.LineRuleType.AUTO }, border: { bottom: { color: accent, size: 12, space: 8, style: d.BorderStyle.SINGLE } }, children: [new d.TextRun({ text: brand.org + (info?.projectName ? " · " + info.projectName : ""), font: "Manrope", size: 19, color: "5A6675" })] }));
  if (safeLogo(brand.logo)) kids.unshift(new d.Paragraph({ keepNext: true, spacing: { after: 160, line: 240, lineRule: d.LineRuleType.AUTO }, children: [new d.ImageRun({ type: brand.logo!.startsWith("data:image/jpeg") ? "jpg" : "png", data: Uint8Array.from(atob(brand.logo!.split(",")[1]), c => c.charCodeAt(0)), transformation: logoDimensions(brand.logo) })] }));
  kids.push(new d.Paragraph({ spacing: { after: 200 }, children: [new d.TextRun({ text: KIT_REVIEW_NOTICE, font: "Manrope", size: 17, italics: true })] }));
  for (const b of blocks) { if (b.h) kids.push(new d.Paragraph({ heading: d.HeadingLevel.HEADING_2, keepNext: true, spacing: { before: 280, after: 120, line: 276, lineRule: d.LineRuleType.AUTO }, children: [new d.TextRun({ text: launchMoneyText(b.h), font: "Fraunces", color: accent, bold: true })] })); for (const p of b.p) kids.push(new d.Paragraph({ spacing: { after: 180, line: 320, lineRule: d.LineRuleType.AUTO }, children: [new d.TextRun({ text: launchMoneyText(p), font: "Manrope", size: 22 })] })); }
  return d.Packer.toBlob(new d.Document({ styles: { default: { document: { run: { font: "Manrope", size: 22, color: primary }, paragraph: { spacing: { after: 180 } } } } }, sections: [{ properties: { page: { margin: { bottom: 900 } } }, footers: { default: new d.Footer({ children: [new d.Paragraph({ alignment: d.AlignmentType.CENTER, spacing: { after: 0, line: 240, lineRule: d.LineRuleType.AUTO }, children: [new d.TextRun({ text: POWERED_BY + " · Page ", size: 16 }), new d.TextRun({ children: [d.PageNumber.CURRENT], size: 16 })] })] }) }, children: kids }] }));
}

export function CaseFaqPanel({ readOnly = false, info, goal, onInfo, campaignId, ownerTenant, donors = [] }: PlanProps) {
  const cs = useMemo(() => generateCase(info, goal), [info, goal]);
  const faq = useMemo(() => generateFaq(info, goal), [info, goal]);
  const chart = useMemo(() => (goal > 0 ? buildGiftChart(goal) : null), [goal]);
  const [q, setQ] = useState(""); const [a, setA] = useState("");
  const flags = JSON.stringify([cs, faq]).split("[ADD:").length - 1;
  return (
    <div className="space-y-6">
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold text-[rgb(var(--navy))]">Case for support</h2>
          <div className="flex gap-2"><button type="button" className={btn2} onClick={() => save(`${fname(info.orgName)}-Case-Summary.pdf`, import("@/lib/campaign-platform/kit-pdf").then(m => m.kitPdfBlob(info, campaignKit(info, goal, donors), "case")))}>Download PDF</button><button type="button" className={btn} onClick={async () => save(`${fname(info.orgName)}-Case-Summary.docx`, wordBlob(cs.title, cs.sections.map((s) => ({ h: s.heading || undefined, p: s.paras })), info))}>Download Word</button></div></div>
        <p role="note" className="my-3 text-xs leading-5">{KIT_REVIEW_NOTICE}</p>
        <p className="mb-3 text-sm text-[rgb(var(--ink))]/65">{flags ? `${flags} item${flags > 1 ? "s" : ""} still marked [ADD: ...]. Fill them on the Campaign Info tab.` : "No open items."} Review every claim before it goes to a donor. You approve all facts, and your own counsel reviews gift language.</p>
        <NarrativeEditor kind="case" {...{info, goal, onInfo, readOnly, campaignId, ownerTenant}} />
        {cs.sections.map((s, n) => <div key={n}>{s.heading && <h3 className="mt-4 font-semibold text-[rgb(var(--navy))]">{s.heading}</h3>}{s.paras.map((p, j) => <p key={j} className={`mt-3 max-w-prose text-[15px] leading-7 ${p.includes("[ADD:") ? "text-amber-800" : ""}`}>{p}</p>)}</div>)}
      </section>
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold text-[rgb(var(--navy))]">Frequently asked questions</h2>
          <div className="flex gap-2"><button type="button" className={btn2} onClick={() => save(`${fname(info.orgName)}-FAQs.pdf`, import("@/lib/campaign-platform/kit-pdf").then(m => m.kitPdfBlob(info, campaignKit(info, goal, donors), "faq")))}>Download PDF</button><button type="button" className={btn} onClick={async () => save(`${fname(info.orgName)}-FAQs.docx`, wordBlob(`${info.orgName || "Campaign"} FAQs`, faq.map((f) => ({ p: [`Q: ${f.q}`, `A: ${f.a}`] })), info))}>Download Word</button></div></div>
        <p role="note" className="my-3 text-xs leading-5">{KIT_REVIEW_NOTICE}</p>
        {faq.map((f: Faq, n) => <div key={n} className="mt-3 text-sm"><p className="font-semibold">{f.q}</p><p className={f.a.includes("[ADD:") ? "text-amber-800" : ""}>{f.a}</p></div>)}
        <div className="mt-5 grid gap-2 md:grid-cols-[1fr_1fr_auto]"><input disabled={readOnly} className={inp} placeholder="Add your own question" value={q} onChange={(e) => setQ(e.target.value)} /><input disabled={readOnly} className={inp} placeholder="Answer" value={a} onChange={(e) => setA(e.target.value)} /><button type="button" className={btn2} disabled={readOnly || !q.trim() || !a.trim()} onClick={() => { onInfo({ ...info, extraFaqs: [...info.extraFaqs, { q, a }] }); setQ(""); setA(""); }}>Add</button></div>
      </section>
      {chart && <p className="text-xs text-[rgb(var(--ink))]/55">The gift-count answer uses your goal-sized gift chart ({usd(goal)}).</p>}
    </div>
  );
}

export function SurveyPanel({ readOnly = false, info, onInfo }: PlanProps) {
  const [who, setWho] = useState(""); const [ans, setAns] = useState<Record<string, string>>({}); const [open, setOpen] = useState(false);
  const qs = info.survey.questions; const t = tally(info);
  const setQs = (questions: SurveyQuestion[]) => onInfo({ ...info, survey: { ...info.survey, questions } });
  const toggle = (q: SurveyQuestion, o: string) => setAns((x) => { const cur = (x[q.id] ?? "").split("|").filter(Boolean); const next = q.multi ? (cur.includes(o) ? cur.filter((c) => c !== o) : [...cur, o]) : [o]; return { ...x, [q.id]: next.join("|") }; });
  return (
    <div className="space-y-6">
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold text-[rgb(var(--navy))]">Survey call</h2>
          <button type="button" className={btn} onClick={async () => save(`${fname(info.orgName)}-Survey-Call.docx`, wordBlob(`${info.orgName || "Campaign"} Donor Assessment Survey Call`, surveyScript(info).split("\n\n").map((p) => ({ p: [p] })), info))}>Download call script</button></div>
        <p className="mb-3 text-sm text-[rgb(var(--ink))]/65">Standard donor-assessment questions you can edit. Use it as a call script, log each person's answers below, and watch the results build. This version is for calls you make yourself. It does not send emails or texts.</p>
        <p role="note" className="my-3 text-xs leading-5">{KIT_REVIEW_NOTICE}</p>
        <ol className="space-y-2 text-sm">{qs.map((q, n) => <li key={q.id} className="rounded border border-[rgb(var(--line))] p-2"><textarea disabled={readOnly} className={inp} rows={2} value={q.text} onChange={(e) => setQs(qs.map((x) => (x.id === q.id ? { ...x, text: e.target.value } : x)))} aria-label={`Question ${n + 1}`} />{q.options && <p className="mt-1 text-xs text-[rgb(var(--ink))]/55">{q.options.join(" · ")}</p>}</li>)}</ol>
      </section>
      <section className={card}>
        <div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-[rgb(var(--navy))]">Log a call ({info.survey.responses.length} so far)</h2><button disabled={readOnly} type="button" className={btn2} onClick={() => setOpen(!open)}>{open ? "Close" : "New response"}</button></div>
        {open && <div className="mt-3 space-y-3"><input disabled={readOnly} className={inp} placeholder="Name of person interviewed" value={who} onChange={(e) => setWho(e.target.value)} />
          {qs.map((q, n) => <div key={q.id} className="text-sm"><p className="font-medium">{n + 1}. {q.text}</p>{q.options ? <div className="mt-1 flex flex-wrap gap-1.5">{q.options.map((o) => <button disabled={readOnly} key={o} type="button" onClick={() => toggle(q, o)} aria-pressed={(ans[q.id] ?? "").split("|").includes(o)} className={`rounded-full border px-3 py-1 text-xs ${(ans[q.id] ?? "").split("|").includes(o) ? "border-[rgb(var(--navy))] bg-[rgb(var(--navy))] text-white" : "border-[rgb(var(--line))]"}`}>{o}</button>)}</div> : <textarea disabled={readOnly} className={inp} rows={2} value={ans[q.id] ?? ""} onChange={(e) => setAns({ ...ans, [q.id]: e.target.value })} />}</div>)}
          <button type="button" className={btn} disabled={readOnly || !who.trim()} onClick={() => { onInfo({ ...info, survey: { ...info.survey, responses: [...info.survey.responses, { id: String(Date.now()), who: who.trim(), date: new Date().toISOString().slice(0, 10), answers: ans }] } }); setWho(""); setAns({}); setOpen(false); }}>Save response</button></div>}
      </section>
      {info.survey.responses.length > 0 && <section className={card}><h2 className="mb-3 text-lg font-semibold text-[rgb(var(--navy))]">Results so far</h2>{t.map(({ q, counts }) => <div key={q.id} className="mb-3 text-sm"><p className="font-medium">{q.text}</p><p className="text-[rgb(var(--ink))]/70">{Object.entries(counts).filter(([, c]) => c > 0).map(([o, c]) => `${o}: ${c}`).join(" · ") || "No answers yet"}</p></div>)}</section>}
    </div>
  );
}

export function WebsitePanel({ readOnly = false, info, goal, raised, onInfo, campaignId, ownerTenant }: PlanProps) {
  const thermo = info.websiteSettings?.showThermometer ?? true;
  const html = useMemo(() => websiteHtml(info, goal, raised, thermo), [info, goal, raised, thermo]);
  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold text-[rgb(var(--navy))]">Campaign website</h2>
        <button type="button" className={btn} onClick={() => save(`${fname(info.orgName)}-campaign-page.html`, new Blob([html], { type: "text/html" }))}>Download page</button></div>
      <p className="mb-3 text-sm text-[rgb(var(--ink))]/65">A one-page public site built from your case and FAQ, with a gift or pledge button that emails your campaign contact. It shows no donor or prospect names. Unfinished sections are left out. You decide where and when to publish it. Downloading does not publish anything.</p>
      <p role="note" className="my-3 text-xs leading-5">{KIT_REVIEW_NOTICE}</p>
      <WebsitePhotos {...{info,goal,onInfo,readOnly,campaignId,ownerTenant}} />
      <NarrativeEditor kind="website" {...{info,goal,onInfo,readOnly,campaignId,ownerTenant}} />
      <label className="mb-3 flex items-center gap-2 text-sm"><input disabled={readOnly} type="checkbox" checked={thermo} onChange={(e) => onInfo({ ...info, websiteSettings: { showThermometer: e.target.checked } })} /> Show progress bar ({usd(raised)} committed of {usd(goal)})</label>
      <iframe title="Website preview" sandbox="" srcDoc={html} className="h-[520px] w-full rounded-lg border border-[rgb(var(--line))]" />
    </section>
  );
}
