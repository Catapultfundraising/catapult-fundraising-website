"use client";

// Slice 1 of the DIY campaign platform: upload -> map fields -> preview -> generated dashboard (gift chart + GC2P).
// Browser copy plus signed-in account persistence; assistant context is processed server-side.
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatDollars } from "@/lib/gift-chart";
import {
  GIFT_FIELDS, SAMPLE_GIFTS_CSV, TEMPLATE_CSV, autoMap, buildDashboard, buildGifts, buildProspects, readTable,
  type FieldMap, type TenantRecord,
} from "@/lib/campaign-platform/tenant";
import { CampaignTeam, accessRequest } from "@/components/campaign-team";
import { installCampaignGuard, authorizeCampaignDownload } from "@/lib/campaign-platform/client-access";
import { CampaignEdge } from "@/components/campaign-assistant";
import { CampaignOnboarding } from "@/components/campaign-onboarding";
import { campaignSizeError } from "@/lib/campaign-platform/onboarding";
import { withInfo } from "@/lib/campaign-platform/campaign-info";
import { DemoDataDashboard, type DashboardData } from "@/components/demo-data-dashboard";
import { tenantToDonors, applyEdit, applyNotes, addPerson, addGift } from "@/lib/campaign-platform/adapter";
import { withIdentities } from "@/lib/campaign-platform/identity";
import { reviewRefresh } from "@/lib/campaign-platform/refresh";
import { enrichTenant, enrichedCsv, sampleProvider } from "@/lib/campaign-platform/enrich";

const NAVY = "#15212e"; const GOLD = "#b28c46";
const KEY = "catapult-campaign-platform-preview:v1";
type Table = { headers: string[]; rows: string[][] } | null;

function download(name: string, text: string) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = name; a.click();
}

function UploadStep<F extends { key: string; label: string; required: boolean; hints: readonly string[]; group?: string }>({ title, fields, table, setTable, map, setMap, sample, sampleName }: {
  title: string; fields: readonly F[]; table: Table; setTable: (t: Table) => void; map: FieldMap; setMap: (m: FieldMap) => void; sample: string; sampleName: string;
}) {
  const [err, setErr] = useState("");
  async function load(text: string) {
    try { const t = readTable(text); setTable(t); setMap(autoMap(t.headers, fields)); setErr(""); } catch (e) { setErr((e as Error).message); }
  }
  return (
    <section className="rounded-lg border bg-white p-5 space-y-3">
      <h2 className="text-lg font-semibold" style={{ color: NAVY }}>{title}</h2>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <input type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (f) await load(await f.text()); }} />
        <button className="underline" style={{ color: GOLD }} onClick={() => load(sample)}>Use sample data</button>
        <button className="underline text-gray-500" onClick={() => download(sampleName, sample)}>Download sample file</button>
        <button className="underline text-gray-500" onClick={() => download("campaign-data-template.csv", TEMPLATE_CSV)}>Download blank template (all recommended fields)</button>
      </div>
      {err && <p className="text-sm text-red-700">{err}</p>}
      {table && (
        <div className="space-y-2">
          <p className="text-sm text-gray-600">{table.rows.length} rows found. Check that each field matches the right column.</p>
          <p className="text-xs text-gray-500">Only a name is required. Fields not in your file can stay unmatched, but more fields give better ratings and matching. Deceased and do-not-solicit rows are left out of ratings and GC2P.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {fields.map((f) => (
              <label key={f.key} className="text-sm flex items-center gap-2">
                <span className="w-44 text-xs">{f.group ? `${f.group}: ` : ""}{f.label}{f.required && " *"}</span>
                <select className="border rounded px-2 py-1 flex-1" value={map[f.key] ?? -1} onChange={(e) => setMap({ ...map, [f.key]: Number(e.target.value) })}>
                  <option value={-1}>{f.required ? "Choose a column" : "Not in my file"}</option>
                  {table.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                </select>
              </label>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function CampaignPlatformPreview({ allowRefresh = false }: { allowRefresh?: boolean }) {
  const [name, setName] = useState("Sample Community Foundation");
  const [goal, setGoal] = useState(2_500_000);
  const [gt, setGt] = useState<Table>(null); const [gm, setGm] = useState<FieldMap>({});
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [who, setWho] = useState<string | null>(null); const [em, setEm] = useState(""); const [pw, setPw] = useState(""); const [msg, setMsg] = useState("");
  const [tenant, setTenant] = useState<TenantRecord | null>(null);
  const [campaigns,setCampaigns]=useState<TenantRecord[]>([]);
  const [inviteToken,setInviteToken]=useState("");
  const [accessEpoch,setAccessEpoch]=useState(0);
  const activeTenant=useRef<TenantRecord|null>(null); activeTenant.current=tenant;
  const readOnly=tenant?.access?.role==="viewer";
  function denyAccess(text="Campaign permission could not be confirmed. Reload or select an accessible campaign.") {
    if(saveTimer.current)clearTimeout(saveTimer.current);
    generation.current++;setAccessEpoch(x=>x+1);setRecovery(null);setCampaigns([]);setTenant(null);activeTenant.current=null;setSetupOpen(false);setGt(null);
    try{localStorage.removeItem(browserKey(scope.current));}catch{}
    clearRefresh();setMsg(text);
  }
  async function checkAccess(expected=activeTenant.current, quiet=false) {
    if(!expected||!scope.current)return !scope.current;
    const epoch=generation.current,owner=expected.access?.tenantId;
    if(!owner)return false; // A signed-in unsaved campaign must save before download.
    try{
      const j=await accessRequest({op:"check",ref:{tenantId:owner,id:expected.id}});
      if(epoch!==generation.current||activeTenant.current?.id!==expected.id||activeTenant.current?.access?.tenantId!==owner)return false;
      if(j.role!==expected.access?.role){
        setAccessEpoch(x=>x+1);setRecovery(null);
        const r=await fetch("/api/campaign-platform/campaigns",{cache:"no-store"});const c=await r.json();
        const current=c.campaigns?.find((t:TenantRecord)=>t.id===expected.id&&t.access?.tenantId===owner);
        if(!r.ok||!current){denyAccess();return false;}
        generation.current++;setTenant(current);activeTenant.current=current;setSetupOpen(false);
        setMsg(`Campaign access changed to ${j.role}. Saved campaign reloaded.`);return false;
      }
      return true;
    }catch(e){if(epoch===generation.current){if((e as {status?:number}).status===403||(e as {status?:number}).status===404||(e as {status?:number}).status===401)denyAccess((e as Error).message);else if(!quiet)setMsg("Could not confirm access. Retry when connected.");}return false;}
  }
  async function reloadCampaigns(select?:{id:string;tenantId:string}){
    const r=await fetch("/api/campaign-platform/campaigns",{cache:"no-store"}),j=await r.json();
    if(!r.ok)throw new Error(j.error||"Campaigns unavailable.");setCampaigns(j.campaigns??[]);
    const chosen=select?j.campaigns?.find((t:TenantRecord)=>t.id===select.id&&t.access?.tenantId===select.tenantId):j.campaigns?.[0];
    if(chosen){generation.current++;loaded(chosen);}return chosen;
  }
  async function acceptInvite(){
    try{const j=await accessRequest({op:"redeem",token:inviteToken});setInviteToken("");history.replaceState(null,"",location.pathname+location.search);await reloadCampaigns(j);setMsg("Invitation accepted. Campaign access is now active.");}catch(e){setMsg((e as Error).message);}
  }
  useEffect(()=>{const h=new URLSearchParams(location.hash.slice(1));const token=h.get("invite");if(token){setInviteToken(token);history.replaceState(null,"",location.pathname+location.search);}},[]);
  useEffect(()=>{
    const expected=tenant,epoch=generation.current;
    const remove=installCampaignGuard(async()=>epoch===generation.current&&await checkAccess(expected));
    const focus=()=>{if(expected&&scope.current)void checkAccess(expected,true);};
    window.addEventListener("focus",focus);document.addEventListener("visibilitychange",focus);
    return()=>{remove();window.removeEventListener("focus",focus);document.removeEventListener("visibilitychange",focus);};
  },[tenant?.id,tenant?.access?.tenantId,tenant?.access?.role,who,accessEpoch]); // eslint-disable-line react-hooks/exhaustive-deps
  const [setupOpen, setSetupOpen] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editRevision = useRef(0);
  const [recovery, setRecovery] = useState<TenantRecord | null>(null);
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const scope = useRef<string | null>(null);
  const generation = useRef(0);
  const browserKey = (email: string | null) => email ? `${KEY}:${email.toLowerCase()}` : KEY;
  const remember = (t: TenantRecord) => { if(t.access&&!t.access.owner)return; try { localStorage.setItem(browserKey(scope.current), JSON.stringify(t)); } catch { setMsg("Browser storage is full. Keep this page open and save to your account, or remove an attachment."); } };
  const loaded = (t: TenantRecord) => { setTenant(t); setSetupOpen(!!t.info?.setup && !t.info.setup.completed); if (scope.current && t.access?.owner && t.access.role!=="viewer") try { const raw = localStorage.getItem(browserKey(scope.current)); const copy = raw ? JSON.parse(raw) : null; if (copy?.id === t.id && copy?.access?.tenantId===t.access?.tenantId && JSON.stringify(copy) !== JSON.stringify(t)) setRecovery(copy); } catch {} };
  const [refreshOpen, setRefreshOpen] = useState(false);
  const [rt, setRt] = useState<Table>(null);
  const [rm, setRm] = useState<FieldMap>({});
  const [nameFallback, setNameFallback] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  useEffect(() => { const epoch = generation.current; let active = true; fetch("/api/campaign-platform/login").then((r) => r.json()).then(async (j) => {
    if (!active || generation.current !== epoch) return;
    scope.current = j.email ?? null; setWho(j.email ?? null);
    if (j.email) { const c = await fetch("/api/campaign-platform/campaigns",{cache:"no-store"}).then((r) => r.json()); if (active && generation.current === epoch) {setCampaigns(c.campaigns??[]);if(c.campaigns?.[0])loaded(c.campaigns[0]);else if(c.error)setMsg(c.error);} }
    else { try { const local = localStorage.getItem(KEY); if (local) loaded(JSON.parse(local)); } catch {} }
  }).catch(() => { setMsg("Could not check your session. Please sign in again."); }); return () => { active = false; if (saveTimer.current) clearTimeout(saveTimer.current); }; }, []);
  async function signIn() {
    generation.current++;
    const r = await fetch("/api/campaign-platform/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: em, password: pw }) });
    const j = await r.json(); if (!r.ok) { setMsg(j.error ?? "Sign-in failed"); return; }
    generation.current++; scope.current = j.email; setRecovery(null); setTenant(null); setWho(j.email); setPw(""); setMsg(""); clearRefresh();
    const c = await fetch("/api/campaign-platform/campaigns").then((x) => x.json()).catch(() => ({}));
    setCampaigns(c.campaigns??[]); if (c.campaigns?.[0]) loaded(c.campaigns[0]); else { setTenant(null); setMsg(c.error ? `Could not load saved campaigns: ${c.error}` : "No saved campaign on this account yet. Create one below and it will save automatically."); }
  }
  async function register() {
    generation.current++;
    const r = await fetch("/api/campaign-platform/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: em, password: pw }) });
    const j = await r.json(); if (!r.ok) { setMsg(j.error ?? "Could not create account"); return; }
    generation.current++; scope.current = j.email; setRecovery(null); setTenant(null); setWho(j.email); setCampaigns([]); setPw(""); setMsg("Account created. Create your campaign below to begin guided setup. A donor file is optional.");
  }
  async function signOut() { if (saveTimer.current) clearTimeout(saveTimer.current); setRecovery(null); generation.current++; scope.current = null; clearRefresh(); await fetch("/api/campaign-platform/login", { method: "DELETE" }); setWho(null); setCampaigns([]); setTenant(null); setGt(null); setMsg(""); setSetupOpen(false); }
  async function saveRemote(t: TenantRecord | null = tenant, auto = false) {
    if (!t || t.access?.role==="viewer") return false;
    const sizeError = campaignSizeError(t); if (sizeError) { setMsg(sizeError); return false; }
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null; }
    const email = scope.current, epoch = generation.current, revision = editRevision.current;
    if (!email) { setMsg("Saved in this browser only. Sign in to save to your account."); return false; }
    setMsg("Saving changes to your account…");
    const snapshot = JSON.stringify(t);
    const pending = saveQueue.current.catch(() => {}).then(async () => {
      if (scope.current !== email || generation.current !== epoch) return false;
      try {
        const r = await fetch("/api/campaign-platform/campaigns", { method: "POST", headers: { "content-type": "application/json" }, body: snapshot });
        const j = await r.json().catch(() => ({}));
        if(!r.ok&&(r.status===401||r.status===403||r.status===404)){if(scope.current===email&&generation.current===epoch)denyAccess(j.error);return false;}
        if(r.ok&&!t.access&&scope.current===email&&generation.current===epoch){await reloadCampaigns({id:t.id,tenantId:j.tenantId});}
        if (scope.current === email && generation.current === epoch && revision === editRevision.current) setMsg(r.ok ? "Saved to your account" : `Save failed: ${j.error ?? r.status}. Keep this page open and retry.`);
        return r.ok;
      } catch { if (scope.current === email && generation.current === epoch && revision === editRevision.current) setMsg("Save failed (network). Your browser copy is retained; retry saving."); return false; }
    });
    saveQueue.current = pending;
    return pending;
  }

  const giftsReady = !!gt && GIFT_FIELDS.every((f) => !f.required || gm[f.key] >= 0);
  const goalOk = goal >= 100_000 && goal <= 500_000_000;

  async function create() {
    const epoch = generation.current;
    const g = gt ? buildGifts(gt.rows, gm) : { gifts: [], constituents: [], problems: [] };
    setProblems(g.problems.slice(0, 8));
    if (gt && !g.constituents.length) return;
    const base: TenantRecord = { id: `t-${Date.now()}`, name: name.trim() || "My campaign", goal, createdAt: new Date().toISOString(), gifts: g.gifts, prospects: [], constituents: g.constituents, info: withInfo({ orgName: name.trim(), setup: { version: 1, step: 0, values: { primary: "#0E1E31", accent: "#B28C46", currency: "USD" }, attachments: [] } }) };
    // Sample DonorSearch results only (fictitious). Live searches arrive with the server-side queue.
    const t = withIdentities(await enrichTenant(base, sampleProvider, (d, n) => setProgress([d, n])));
    if (generation.current !== epoch) return;
    setProgress(null); remember(t); setTenant(t); setSetupOpen(true);
    if (who) await saveRemote(t, true);
  }
  function reset() { if (saveTimer.current) clearTimeout(saveTimer.current); setRecovery(null); generation.current++; clearRefresh(); localStorage.removeItem(browserKey(scope.current)); setSetupOpen(false); setTenant(null); setGt(null); setProblems([]); }

  const refresh = useMemo(() => {
    if (!tenant || !rt) return null;
    try { return { review: reviewRefresh(tenant, rt.rows, rm, nameFallback), error: "" }; }
    catch (e) { return { review: null, error: (e as Error).message }; }
  }, [tenant, rt, rm, nameFallback]);
  const clearRefresh = () => { setRefreshOpen(false); setRt(null); setRm({}); setNameFallback(false); };
  const dash = useMemo(() => (tenant ? buildDashboard(tenant) : null), [tenant]);
  // Every manual change updates the tenant record, keeps a browser copy, and saves to the signed-in account.
  const renderEpoch = generation.current;
  const commit = (incoming: TenantRecord) => { if (readOnly)return; if (renderEpoch !== generation.current || who !== scope.current) return; const t = withIdentities(incoming); const error = campaignSizeError(t); if (error) { setMsg(error); return; } setTenant(t); remember(t); editRevision.current++; if (who) { setMsg("Changes saved in this browser; saving to your account…"); if (saveTimer.current) clearTimeout(saveTimer.current); saveTimer.current = setTimeout(() => { void saveRemote(t, true); }, 500); } else setMsg("Saved in this browser only. Sign in to save to your account."); };
  const data: DashboardData | null = useMemo(() => (tenant ? {
    org: tenant.name, campaign: tenant.info?.projectName || "Campaign", asOf: new Date().toLocaleDateString("en-US"), goal: tenant.goal, donors: tenantToDonors(tenant),
    tenant: {
      onAssign: (id, patch) => commit(applyEdit(tenant, id, patch)), onNotes: (id, notes) => commit(applyNotes(tenant, id, notes)),
      info: withInfo({ orgName: tenant.name, ...tenant.info }), raised: dash?.raised ?? 0, onInfo: (i) => commit({ ...tenant, info: i }), onGoal: (g) => commit({ ...tenant, goal: g }),
      onAddPerson: (n, x) => commit(addPerson(tenant, n, x)), onAddGift: (d, a, k, dt) => commit(addGift(tenant, d, a, k, dt)),
      campaignId: tenant.id, signedIn: !!who, readOnly,
    },
  } : null), [tenant, who]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="mx-auto max-w-5xl p-4 sm:p-6 pb-24 space-y-6" style={{ color: NAVY }}>
      <header className="space-y-3 bg-white p-5">
        <Image src="/brand/catapult-launch.png" alt="Catapult Launch" width={1035} height={307} priority className="h-auto w-[min(100%,22rem)]" />
        <p className="text-xs uppercase tracking-widest" style={{ color: GOLD }}>Internal preview · sample data only</p>
        <h1 className="sr-only">Catapult Launch campaign dashboard</h1>
        <p className="text-gray-600 text-sm">Start a campaign with guided setup, or upload a constituent file first. The platform adds DonorSearch ratings (sample results in this preview), then builds your campaign dashboard, gift chart and Gift Chart to Prospects. A browser copy is kept locally. Signed-in changes save to your account; Ask CAT sends your campaign context for AI processing.</p>
      </header>

      <section id="campaign-account" className="rounded-lg border bg-white p-4 text-sm flex flex-wrap items-center gap-3">
        {who ? (<><span>Signed in as <b>{who}</b></span>{tenant && !readOnly && <button className="rounded px-3 py-1 text-white" style={{ background: NAVY }} onClick={() => saveRemote()}>Save campaign</button>}<button className="underline text-gray-500" onClick={signOut}>Sign out</button></>) : (<>
          <input id="campaign-account-email" aria-label="Account email" className="border rounded px-2 py-1" placeholder="Email" value={em} onChange={(e) => setEm(e.target.value)} />
          <input className="border rounded px-2 py-1" type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <button className="rounded px-3 py-1 text-white" style={{ background: NAVY }} onClick={signIn}>Sign in</button>
          <button className="rounded px-3 py-1 border" onClick={register}>Create account</button>
          <span className="text-gray-500">Create an account (password 10+ characters) or sign in to save and reopen campaigns. Without signing in, data stays in this browser.</span></>)}
        {msg && <span className="text-gray-600">{msg}</span>}
      </section>

      {who&&campaigns.length>0&&<label className="block text-sm">Campaign<select aria-label="Active campaign" className="ml-2 max-w-full border rounded p-2" value={tenant?JSON.stringify([tenant.access?.tenantId,tenant.id]):""} onChange={e=>{const [owner,id]=JSON.parse(e.target.value);const next=campaigns.find(c=>c.id===id&&c.access?.tenantId===owner);if(next){if(saveTimer.current)clearTimeout(saveTimer.current);generation.current++;setRecovery(null);clearRefresh();loaded(next);void checkAccess(next);}}}>{!tenant&&<option value="">Choose campaign</option>}{campaigns.map(c=><option key={`${c.access?.tenantId}/${c.id}`} value={JSON.stringify([c.access?.tenantId,c.id])}>{c.name} · {c.access?.role}</option>)}</select><button className="ml-3 underline" onClick={()=>{reset();}}>New campaign</button></label>}
      {inviteToken&&<section className="rounded-lg border bg-amber-50 p-4 text-sm space-y-2"><h2 className="font-semibold">Private campaign invitation</h2><p>Sign in or create an account with the intended recipient’s email, then accept. Only that account email and this private one-use link can redeem access. No automatic email was sent.</p>{who&&<button className="rounded border bg-white p-2" onClick={()=>void acceptInvite()}>Accept campaign invitation as {who}</button>}<button className="ml-3 underline" onClick={()=>setInviteToken("")}>Dismiss invitation</button></section>}
      {recovery && !readOnly && <section role="status" className="bg-amber-50 p-4 text-sm space-x-3"><span>A different browser copy of this campaign was retained, possibly from an unconfirmed save. The saved account version is displayed. Review before restoring.</span><button className="underline" onClick={() => { commit({...recovery,access:tenant?.access}); setRecovery(null); }}>Restore browser copy</button><button className="underline" onClick={() => { setRecovery(null); if (tenant) remember(tenant); }}>Keep account version</button></section>}
      {!tenant || !dash ? (
        <>
          <section className="rounded-lg border bg-white p-5 grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Organization<input className="mt-1 w-full border rounded px-2 py-1" value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="text-sm">Campaign goal ($100,000 to $500,000,000)<input type="number" className="mt-1 w-full border rounded px-2 py-1" value={goal} onChange={(e) => setGoal(Number(e.target.value))} /></label>
          </section>
          <UploadStep title="Optional constituent file (you can upload during setup or later)" fields={GIFT_FIELDS} table={gt} setTable={setGt} map={gm} setMap={setGm} sample={SAMPLE_GIFTS_CSV} sampleName="sample-constituents.csv" />
          {problems.length > 0 && <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded p-3"><p className="font-medium">Some rows were skipped:</p><ul className="list-disc pl-5">{problems.map((p) => <li key={p}>{p}</li>)}</ul></div>}
          <button disabled={(!!gt && !giftsReady) || !goalOk || !!progress} onClick={create} className="rounded px-5 py-2 text-white disabled:opacity-40" style={{ background: NAVY }}>{progress ? `Adding ratings ${progress[0]} of ${progress[1]}` : gt ? "Create campaign with this donor file" : "Create campaign & start setup (no donor file yet)"}</button>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2"><h2 className="text-2xl font-semibold">{tenant.name}</h2>
              {!readOnly&&<button className="text-xs underline text-gray-500" onClick={async () => { const n = window.prompt("Campaign title", tenant.name); if (!n || !n.trim()) return; const t = { ...tenant, name: n.trim().slice(0, 120), info: withInfo({ ...tenant.info, orgName: n.trim().slice(0, 120) }) }; commit(t); }}>Rename</button>}</div>
            <button onClick={reset} className="text-sm underline text-gray-500">Start over</button>
          </div>
          {allowRefresh && !readOnly && <section className="rounded-lg border bg-white p-4 space-y-3">
            <button className="underline text-sm" onClick={() => { if (refreshOpen) clearRefresh(); else setRefreshOpen(true); }}>{refreshOpen ? "Cancel file refresh" : "Refresh this campaign from a constituent file"}</button>
            {refreshOpen && <>
              <p className="text-sm text-gray-600">Review before applying. Matching Prospect IDs update imported facts. Missing people stay; manual assignments, asks, stages, notes and people are protected. Missing optional facts and existing solicitation exclusions stay. No screening runs during refresh. New people remain unrated.</p>
              <UploadStep title="Refresh constituent file" fields={GIFT_FIELDS} table={rt} setTable={setRt} map={rm} setMap={setRm} sample={SAMPLE_GIFTS_CSV} sampleName="sample-constituents.csv" />
              <label className="flex gap-2 text-sm"><input type="checkbox" checked={nameFallback} onChange={(e) => setNameFallback(e.target.checked)} />Allow exact name fallback when a Prospect ID is missing (after checking names)</label>
              {refresh?.error && <p role="alert" className="text-sm text-red-700">{refresh.error}</p>}
              {refresh?.review && <div className="text-sm space-y-2" aria-live="polite">
                <p>{refresh.review.matched} matched · {refresh.review.added} new · {refresh.review.retained} absent from file, retained · {refresh.review.renamed} renamed · {refresh.review.nameMatches} matched by name</p>
                <p>{!refresh.review.giftsProvided && <strong>No campaign-amount column mapped: all existing gifts stay unchanged. </strong>}When a campaign-amount column is mapped, imported gifts are replaced only for matched people with fully tracked imported gifts. Existing gifts for {refresh.review.protectedGifts} matched people are protected because they include manual or legacy untracked gifts, or the person was added manually; their file gift amounts will not be applied. New file gifts are treated as a complete campaign ledger per matched person, not incremental payments.</p>
                <button className="rounded px-4 py-2 text-white" style={{ background: NAVY }} onClick={() => { commit(refresh.review!.campaign); clearRefresh(); }}>Apply reviewed refresh</button>
              </div>}
            </>}
          </section>}
          {tenant.access&&who&&<CampaignTeam key={`${tenant.access.tenantId}/${tenant.id}/${tenant.access.role}`} campaign={{tenantId:tenant.access.tenantId,id:tenant.id}} role={tenant.access.role} onDenied={()=>denyAccess()}/>}
          {!readOnly&&<div className="flex flex-wrap items-center gap-3"><button className="rounded px-4 py-2 text-white" style={{ background: NAVY }} onClick={() => setSetupOpen(!setupOpen)}>{setupOpen ? "Hide setup" : tenant.info?.setup?.completed ? "Edit campaign setup" : "Complete campaign setup"}</button><span className="text-sm text-gray-500">Logo, campaign details, supporting documents and download branding</span></div>}
          {setupOpen && !readOnly ? <CampaignOnboarding key={tenant.id} tenant={tenant} onChange={commit} onClose={() => setSetupOpen(false)} saveStatus={msg || (who ? "Campaign loaded from your account. Changes save automatically." : "Changes are kept in this browser. Sign in to save to your account.")} onRetry={() => { remember(tenant); void saveRemote(tenant); }} donorUpload={allowRefresh ? <section className="mt-5 border-t pt-4 space-y-3"><h3 className="font-semibold">Donor file (optional)</h3><p className="text-sm">Review matching before applying. Existing IDs, manual edits and notes stay protected. Uploading never counts the setup funding figures as extra gifts.</p><UploadStep title="Upload / map donor file" fields={GIFT_FIELDS} table={rt} setTable={setRt} map={rm} setMap={setRm} sample={SAMPLE_GIFTS_CSV} sampleName="sample-constituents.csv" />{refresh?.error && <p role="alert" className="text-red-700">{refresh.error}</p>}{refresh?.review && <div className="text-sm"><p>{refresh.review.matched} matched · {refresh.review.added} new · {refresh.review.retained} absent retained. Manual / legacy gifts protected for {refresh.review.protectedGifts} people.</p><button className="underline" onClick={() => { commit(refresh.review!.campaign); clearRefresh(); }}>Apply reviewed donor file</button></div>}</section> : undefined} /> : <DemoDataDashboard key={JSON.stringify([who,tenant.access?.tenantId,tenant.id,tenant.access?.role])} data={data!} />}
          <div className="flex items-center gap-4 text-xs text-gray-500">
            <button className="underline" onClick={async () => { try{const recheck=await authorizeCampaignDownload();const text=enrichedCsv(tenant);await recheck();download("enriched-constituents.csv",text);}catch{setMsg("Download blocked: could not confirm access.");} }}>Download enriched file</button>
            <span>Ratings in this preview are fictitious samples. PIR ordering from this screen comes in a later step.</span>
          </div>
        </>
      )}
      <CampaignEdge key={accessEpoch} accountKey={who} campaignId={tenant?.id} ownerTenant={tenant?.access?.tenantId} onDenied={()=>denyAccess()} />
      <footer className="border-t pt-5 text-center text-xs text-gray-500">Powered by <a className="underline" href="https://catapultfr.com" target="_blank" rel="noreferrer">Catapult Launch · catapultfr.com</a></footer>
    </main>
  );
}
