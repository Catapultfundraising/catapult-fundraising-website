"use client";

// Slice 1 of the DIY campaign platform: upload -> map fields -> preview -> generated dashboard (gift chart + GC2P).
// Browser copy plus signed-in account persistence; assistant context is processed server-side.
import Image from "next/image";
import { CampaignLaunchSales } from "@/components/campaign-launch-sales";
import { shouldShowLaunchSales } from "@/lib/campaign-platform/sales-catalog";
import { SiteFooter } from "@/components/site-footer";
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
import { CampaignOpportunities } from "@/components/campaign-opportunities";
import { CampaignScreeningPanel } from "@/components/campaign-screening";
import { CampaignImportData, CampaignProfileReview } from "@/components/campaign-import-data";
import { annualFields, captureImport } from "@/lib/campaign-platform/import-data";
import { CampaignServicesPanel, type PirIntakeTarget } from "@/components/campaign-services";
import { CampaignReconciliation } from "@/components/campaign-reconciliation";
import { campaignSizeError } from "@/lib/campaign-platform/onboarding";
import { withInfo } from "@/lib/campaign-platform/campaign-info";
import { DemoDataDashboard, type DashboardData } from "@/components/demo-data-dashboard";
import { tenantToDonors, applyEdit, applyNotes, addPerson, addGift } from "@/lib/campaign-platform/adapter";
import { withIdentities } from "@/lib/campaign-platform/identity";
import { reviewRefresh, type ReconciliationChoice } from "@/lib/campaign-platform/refresh";
import { enrichedCsv } from "@/lib/campaign-platform/enrich";
import { preserveReviewedScreening } from "@/lib/campaign-platform/screening-source";

const NAVY = "#15212e"; const GOLD = "#b28c46";
const KEY = "catapult-campaign-platform-preview:v1";
type Table = { headers: string[]; rows: string[][]; raw?: string } | null;

function download(name: string, text: string) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = name; a.click();
}

function UploadStep<F extends { key: string; label: string; required: boolean; hints: readonly string[]; group?: string }>({ title, fields, table, setTable, map, setMap, sample, sampleName }: {
  title: string; fields: readonly F[]; table: Table; setTable: (t: Table) => void; map: FieldMap; setMap: (m: FieldMap) => void; sample: string; sampleName: string;
}) {
  const [err, setErr] = useState("");
  const fileEpoch = useRef(0);
  useEffect(() => () => { fileEpoch.current++; }, []);
  async function load(text: string) {
    try { const t = readTable(text); setTable(t); setMap(autoMap(t.headers, fields)); setErr(""); } catch (e) { setErr((e as Error).message); }
  }
  return (
    <section className="rounded-lg border bg-white p-5 space-y-3">
      <h2 className="text-lg font-semibold" style={{ color: NAVY }}>{title}</h2>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <input className="min-w-0 max-w-full" type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0], ticket = ++fileEpoch.current; if (f) { try { const text = new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer()); if (ticket === fileEpoch.current) await load(text); } catch { if (ticket === fileEpoch.current) setErr("Could not read this UTF-8 CSV file. Export it as UTF-8 and try again."); } } }} />
        <button className="underline" style={{ color: GOLD }} onClick={() => { fileEpoch.current++; void load(sample); }}>Use sample data</button>
        <button className="underline text-gray-500" onClick={() => download(sampleName, sample)}>Download sample file</button>
        <button className="underline text-gray-500" onClick={() => download("campaign-data-template.csv", TEMPLATE_CSV)}>Download blank template (all recommended fields)</button>
      </div>
      {err && <p className="text-sm text-red-700">{err}</p>}
      {table && (
        <div className="space-y-2">
          <p className="text-sm text-gray-600">{table.rows.length} rows found. Check that each field matches the right column.</p>
          <p className="text-xs text-gray-500">Only a name is required to import. No real screening runs on upload. Name/state details can be corrected later. Annual history: use separately labeled columns such as FY 2024 and FY 2025. Original UTF-8 file contents, including unmapped pertinent fields, are retained privately. Conflicting repeated profile facts must be corrected before applying. Deceased and do-not-solicit rows are excluded.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {[...annualFields(table.headers),...fields].map((f) => (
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
  const [entryReady,setEntryReady]=useState(false),[entryDismissed,setEntryDismissed]=useState(false);
  const [recoveredPersistedWork,setRecoveredPersistedWork]=useState(false);
  const entryFocus=useRef<"account"|"preview"|null>(null);
  const [who, setWho] = useState<string | null>(null); const [em, setEm] = useState(""); const [pw, setPw] = useState(""); const [msg, setMsg] = useState("");
  const [tenant, setTenant] = useState<TenantRecord | null>(null);
  const [pirTarget, setPirTarget] = useState<PirIntakeTarget | null>(null);
  const [campaigns,setCampaigns]=useState<TenantRecord[]>([]);
  const [inviteToken,setInviteToken]=useState("");
  const [accessEpoch,setAccessEpoch]=useState(0);
  const activeTenant=useRef<TenantRecord|null>(null); 
  // A newly created signed-in campaign is not editable until the initial save and
  // authoritative owner/access reload finish. Otherwise that reload can replace an early edit.
  const initialOwnershipPending=!!who&&!!tenant&&!tenant.access;
  const readOnly=tenant?.access?.role==="viewer"||tenant?.access?.subscription?.managed===true&&!tenant.access.subscription.service||initialOwnershipPending;
  function showTenant(t:TenantRecord|null){activeTenant.current=t;setTenant(t);}
  function captureScope(){
    const t=activeTenant.current;
    return {epoch:generation.current,email:scope.current,id:t?.id??null,owner:t?.access?.tenantId??null,role:t?.access?.role??null};
  }
  type ScopeTicket=ReturnType<typeof captureScope>;
  function current(ticket:ScopeTicket){
    const now=captureScope();
    return Object.keys(now).every(k=>now[k as keyof ScopeTicket]===ticket[k as keyof ScopeTicket]);
  }
  function clearActive(){
    if(saveTimer.current){clearTimeout(saveTimer.current);saveTimer.current=null;}
    generation.current++;setAccessEpoch(x=>x+1);showTenant(null);setPirTarget(null);setRecovery(null);setSetupOpen(false);setManagementOpen(false);setGt(null);setProgress(null);clearRefresh();
  }
  function denyAccess(text="Campaign permission could not be confirmed. Reload or select an accessible campaign.") {
    clearActive();setCampaigns([]);
    try{localStorage.removeItem(browserKey(scope.current));}catch{}
    setMsg(text);
  }
  async function checkAccess(expected=activeTenant.current,quiet=false,operation?:"download"){
    const ticket=captureScope();
    if(!expected||!ticket.email)return !ticket.email;
    const owner=expected.access?.tenantId;
    if(!owner||ticket.id!==expected.id||ticket.owner!==owner)return false;
    try{
      const j=await accessRequest({op:"check",ref:{tenantId:owner,id:expected.id},operation});
      if(!current(ticket))return false;
      if(j.role!==expected.access?.role||JSON.stringify(j.subscription)!==JSON.stringify(expected.access?.subscription)){
        const response=await fetch("/api/campaign-platform/campaigns",{cache:"no-store"});
        if(!current(ticket))return false;
        const body=await response.json();
        if(!current(ticket))return false;
        const fresh=body.campaigns?.find((t:TenantRecord)=>t.id===expected.id&&t.access?.tenantId===owner);
        if(!response.ok||!fresh){denyAccess();return false;}
        generation.current++;setAccessEpoch(x=>x+1);setRecovery(null);showTenant(fresh);setSetupOpen(false);
        setMsg(`Campaign access changed to ${fresh.access.role}. Saved campaign reloaded.`);return false;
      }
      return true;
    }catch(e){
      if(current(ticket)){
        if([401,403,404].includes((e as {status:number}).status))denyAccess((e as Error).message);
        else if(!quiet)setMsg("Could not confirm access. Retry when connected.");
      }
      return false;
    }
  }
  async function reloadCampaigns(select?:{id:string;tenantId:string},ticket=captureScope(),success?:string){
    if(!current(ticket))return null;
    const response=await fetch("/api/campaign-platform/campaigns",{cache:"no-store"});
    if(!current(ticket))return null;
    const body=await response.json();
    if(!current(ticket))return null;
    if(!response.ok)throw new Error(body.error||"Campaigns unavailable.");
    setCampaigns(body.campaigns??[]);
    const chosen=select?body.campaigns?.find((t:TenantRecord)=>t.id===select.id&&t.access?.tenantId===select.tenantId):body.campaigns?.[0];
    if(success)setMsg(success);
    if(chosen)loaded(chosen);
    return chosen??null;
  }
  async function acceptInvite(){
    const ticket=captureScope(),token=inviteToken;
    try{
      const invitation=await accessRequest({op:"redeem",token});
      if(!current(ticket))return;
      setInviteToken("");history.replaceState(null,"",location.pathname+location.search);
      await reloadCampaigns(invitation,ticket,"Invitation accepted. Campaign access is now active.");
      // reloadCampaigns owns its guarded state update; no unfenced continuation after it.
    }catch(e){if(current(ticket))setMsg((e as Error).message);}
  }
  useEffect(()=>{function intake(){const transient=window as Window&{__catapultLaunchInvite?:string};const token=transient.__catapultLaunchInvite??new URLSearchParams(location.hash.slice(1)).get("invite");delete transient.__catapultLaunchInvite;if(token){setInviteToken(token);if(location.hash)history.replaceState(null,"",location.pathname+location.search);}}intake();window.addEventListener("catapult-launch-invite",intake);window.addEventListener("hashchange",intake);window.addEventListener("popstate",intake);return()=>{window.removeEventListener("catapult-launch-invite",intake);window.removeEventListener("hashchange",intake);window.removeEventListener("popstate",intake);};},[]);
  useEffect(()=>{
    const expected=tenant,epoch=generation.current;
    const remove=installCampaignGuard(async()=>epoch===generation.current&&await checkAccess(expected,false,"download"));
    const focus=()=>{if(expected&&scope.current)void checkAccess(expected,true);};
    window.addEventListener("focus",focus);document.addEventListener("visibilitychange",focus);
    return()=>{remove();window.removeEventListener("focus",focus);document.removeEventListener("visibilitychange",focus);};
  },[tenant?.id,tenant?.access?.tenantId,tenant?.access?.role,who,accessEpoch]); // eslint-disable-line react-hooks/exhaustive-deps
  const [setupOpen, setSetupOpen] = useState(false);
  const [managementOpen, setManagementOpen] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editRevision = useRef(0);
  const [recovery, setRecovery] = useState<TenantRecord | null>(null);
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const scope = useRef<string | null>(null);
  const generation = useRef(0);
  const authQueue=useRef<Promise<unknown>>(Promise.resolve());
  function authRequest(path:string,method:string,ticket:ScopeTicket,body?:object){
    const task=authQueue.current.catch(()=>{}).then(async()=>{
      if(!current(ticket))return null;
      const response=await fetch(path,{method,headers:body?{"content-type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined});
      if(!current(ticket))return null;
      const result=await response.json().catch(()=>({}));
      if(!current(ticket))return null;
      return {response,result};
    });
    authQueue.current=task;return task;
  }
  const browserKey = (email: string | null) => email ? `${KEY}:${email.toLowerCase()}` : KEY;
  const remember = (t: TenantRecord) => { if(t.access&&!t.access.owner)return; try { localStorage.setItem(browserKey(scope.current), JSON.stringify(t)); } catch { setMsg("Browser storage is full. Keep this page open and save to your account, or remove an attachment."); } };
  const loaded = (t: TenantRecord) => { showTenant(t); setSetupOpen(!!t.info?.setup && !t.info.setup.completed); if (scope.current && t.access?.owner && t.access.role!=="viewer") try { const raw = localStorage.getItem(browserKey(scope.current)); const copy = raw ? JSON.parse(raw) : null; if (copy?.id === t.id && copy?.access?.tenantId===t.access?.tenantId && JSON.stringify(copy) !== JSON.stringify(t)) setRecovery(copy); } catch {} };
  const [refreshOpen, setRefreshOpen] = useState(false);
  const [rt, setRt] = useState<Table>(null);
  const [rm, setRm] = useState<FieldMap>({});
  const [nameFallback, setNameFallback] = useState(false);
  const [reconciliationChoices, setReconciliationChoices] = useState<Record<string, ReconciliationChoice>>({});
  const [profilesConfirmed, setProfilesConfirmed] = useState("");
  const [problems, setProblems] = useState<string[]>([]);

  useEffect(()=>{
    let alive=true,ticket=captureScope();
    void(async()=>{
      const response=await fetch("/api/campaign-platform/login");
      if(!alive||!current(ticket))return;
      const session=await response.json();
      if(!alive||!current(ticket))return;
      scope.current=session.email??null;setWho(session.email??null);ticket=captureScope();
      if(session.email)await reloadCampaigns(undefined,ticket);
      else if(current(ticket)){
        try{const local=localStorage.getItem(KEY);if(local){loaded(JSON.parse(local));setRecoveredPersistedWork(true);}}catch{}
      }
    })().catch(()=>{if(alive&&current(ticket)){setEntryDismissed(true);setMsg("Could not check your session. Please sign in again.");}})
      .finally(()=>{if(alive&&current(ticket))setEntryReady(true);});
    return()=>{alive=false;generation.current++;activeTenant.current=null;if(saveTimer.current)clearTimeout(saveTimer.current);};
  },[]); // eslint-disable-line react-hooks/exhaustive-deps
  function beginAccountChange(){
    // Explicit account intent always keeps normal controls available, even if bootstrap is pending.
    setEntryDismissed(true);setEntryReady(true);
    clearActive();scope.current=null;setWho(null);setCampaigns([]);setMsg("");
    return captureScope();
  }
  async function signIn(){
    const credentials={email:em,password:pw},ticket=beginAccountChange();
    try{
      const reply=await authRequest("/api/campaign-platform/login","POST",ticket,credentials);
      if(!reply||!current(ticket))return;
      if(!reply.response.ok){setMsg(reply.result.error??"Sign-in failed");return;}
      scope.current=reply.result.email;setWho(reply.result.email);setPw("");const account=captureScope();
      try{
        const chosen=await reloadCampaigns(undefined,account);
        if(!current(account))return;
        if(!chosen)setMsg("No saved campaign on this account yet. Create one below and it will save automatically.");
      }catch(e){if(current(account))setMsg(`Could not load saved campaigns: ${(e as Error).message}`);}
    }catch{if(current(ticket))setMsg("Sign-in failed (network). Please retry.");}
  }
  async function register(){
    const credentials={email:em,password:pw},ticket=beginAccountChange();
    try{
      const reply=await authRequest("/api/campaign-platform/register","POST",ticket,credentials);
      if(!reply||!current(ticket))return;
      if(!reply.response.ok){setMsg(reply.result.error??"Could not create account");return;}
      setPw("");
      setMsg(reply.result.message??"Check your inbox to verify your email, then sign in.");
    }catch{if(current(ticket))setMsg("Account creation failed (network). Please retry.");}
  }
  async function signOut(){
    const ticket=beginAccountChange();
    try{await authRequest("/api/campaign-platform/login","DELETE",ticket);}
    catch{if(current(ticket))setMsg("Could not confirm sign-out. Please retry before leaving this device.");}
  }
  async function saveRemote(t: TenantRecord | null = tenant, auto = false) {
    if (!t || t.access?.role==="viewer") return false;
    const sizeError = campaignSizeError(t); if (sizeError) { setMsg(sizeError); return false; }
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null; }
    const ticket=captureScope(),revision=editRevision.current;
    if(!ticket.email){setMsg("Saved in this browser only. Sign in to save to your account.");return false;}
    if(ticket.id!==t.id||ticket.owner!==(t.access?.tenantId??null))return false;
    setMsg("Saving changes to your account…");
    const snapshot=JSON.stringify(t);
    const pending=saveQueue.current.catch(()=>{}).then(async()=>{
      if(!current(ticket))return false;
      try{
        const response=await fetch("/api/campaign-platform/campaigns",{method:"POST",headers:{"content-type":"application/json"},body:snapshot});
        if(!current(ticket))return false;
        const body=await response.json().catch(()=>({}));
        if(!current(ticket))return false;
        if(!response.ok&&[401,403,404].includes(response.status)){denyAccess(body.error);return false;}
        if(response.ok&&!t.access){
          const saved=await reloadCampaigns({id:t.id,tenantId:body.tenantId},ticket,"Saved to your account");
          if(!saved&&current(ticket))setMsg("Initial campaign save could not confirm ownership. Retry this same campaign below; do not create another copy.");
          return !!saved;
        }
        if(revision===editRevision.current)setMsg(response.ok?"Saved to your account":`Save failed: ${body.error??response.status}. Keep this page open and retry.`);
        return response.ok;
      }catch{if(current(ticket)&&revision===editRevision.current)setMsg("Save failed (network). Your browser copy is retained; retry saving.");return false;}
    });
    saveQueue.current = pending;
    return pending;
  }

  const giftsReady = !!gt && GIFT_FIELDS.every((f) => !f.required || gm[f.key] >= 0);
  const goalOk = goal >= 100_000 && goal <= 500_000_000;

  async function create() {
    const ticket=captureScope();
    const g = gt ? buildGifts(gt.rows, gm, gt.headers) : { gifts: [], constituents: [], problems: [] };
    setProblems(g.problems.slice(0, 8));
    if (gt && (!g.constituents.length || g.problems.length)) return;
    const base: TenantRecord = { id: `t-${Date.now()}`, name: name.trim() || "My campaign", goal, createdAt: new Date().toISOString(), gifts: g.gifts, prospects: [], constituents: g.constituents, info: withInfo({ orgName: name.trim(), setup: { version: 1, step: 0, values: { primary: "#0E1E31", accent: "#B28C46", currency: "USD" }, attachments: [] } }) };
    // Actual uploads remain unrated. The explicit sample-file option is only a
    // fictional source file, never permission to fabricate real screening.
    let t:TenantRecord;
    try { t = withIdentities(gt ? captureImport(base,gt,gm) : base); const error=campaignSizeError(t);if(error)throw Error(error); }
    catch(error) {setProblems([(error as Error).message]);return;}
    if (!current(ticket)) return;
    setProgress(null); remember(t); showTenant(t); setSetupOpen(true);
    if (who) await saveRemote(t, true);
  }
  function reset() { clearActive(); localStorage.removeItem(browserKey(scope.current)); setSetupOpen(false); showTenant(null); setGt(null); setProblems([]); }

  const refresh = useMemo(() => {
    if (!tenant || !rt) return null;
    try { const review=reviewRefresh(tenant, rt.rows, rm, nameFallback, reconciliationChoices,rt.headers);return { review:{...review,campaign:captureImport(review.campaign,rt,rm)}, error: "" }; }
    catch (e) { return { review: null, error: (e as Error).message }; }
  }, [tenant, rt, rm, nameFallback, reconciliationChoices]);
  const clearRefresh = () => { setRefreshOpen(false); setRt(null); setRm({}); setNameFallback(false); setReconciliationChoices({}); setProfilesConfirmed(""); };
  const setRefreshTable = (table: Table) => { if (!current(renderTicket)) return; setRt(table); setReconciliationChoices({}); setProfilesConfirmed(""); };
  const setRefreshMap = (map: FieldMap) => { if (!current(renderTicket)) return; setRm(map); setReconciliationChoices({}); setProfilesConfirmed(""); };
  const profileFingerprint = JSON.stringify(refresh?.review?.profileDifferences ?? []);
  const profileReview = refresh?.review ? <CampaignProfileReview differences={refresh.review.profileDifferences} confirmed={profilesConfirmed===profileFingerprint} onConfirm={yes=>setProfilesConfirmed(yes?profileFingerprint:"")} /> : null;
  const refreshBlocked = !refresh?.review || !!refresh.review.unresolved || (!!refresh.review.profileDifferences.length && profilesConfirmed!==profileFingerprint);
  const applyReviewedRefresh = () => { if (!refreshBlocked && refresh?.review) { commit(refresh.review.campaign); clearRefresh(); } };
  const dash = useMemo(() => (tenant ? buildDashboard(tenant) : null), [tenant]);
  // Every manual change updates the tenant record, keeps a browser copy, and saves to the signed-in account.
  const renderEpoch = generation.current,renderTicket=captureScope();
  const commit = (incoming: TenantRecord) => {
    if (readOnly || !current(renderTicket) || renderEpoch !== generation.current || who !== scope.current) return;
    let t:TenantRecord;
    try { t=withIdentities(JSON.parse(preserveReviewedScreening(tenant?JSON.stringify(tenant):null,JSON.stringify(incoming)))); }
    catch { setMsg("Could not preserve reviewed screening or original source history. Reload before editing; use a smaller import if the campaign is full.");return; }
    const error = campaignSizeError(t); if (error) { setMsg(error); return; }
    showTenant(t); remember(t); editRevision.current++;
    if (who) { setMsg("Changes saved in this browser; saving to your account…"); if (saveTimer.current) clearTimeout(saveTimer.current); saveTimer.current = setTimeout(() => { void saveRemote(t, true); }, 500); }
    else setMsg("Saved in this browser only. Sign in to save to your account.");
  };
  const data: DashboardData | null = useMemo(() => (tenant ? {
    org: tenant.name, campaign: tenant.info?.projectName || "Campaign", asOf: new Date().toLocaleDateString("en-US"), goal: tenant.goal, donors: tenantToDonors(tenant),
    tenant: {
      onAssign: (id, patch) => commit(applyEdit(tenant, id, patch)), onNotes: (id, notes) => commit(applyNotes(tenant, id, notes)),
      info: withInfo({ orgName: tenant.name, ...tenant.info }), raised: dash?.raised ?? 0, onInfo: (i) => commit({ ...tenant, info: i }), onGoal: (g) => commit({ ...tenant, goal: g }),
      onAddPerson: (n, x) => commit(addPerson(tenant, n, x)), onAddGift: (d, a, k, dt) => commit(addGift(tenant, d, a, k, dt)),
      websiteAdministrator: !!who && tenant.access?.role === "administrator", websiteScope: JSON.stringify([who,tenant.access?.tenantId,tenant.id,tenant.access?.role,renderEpoch]), websiteSource: tenant, onWebsiteDenied: () => { if (current(renderTicket)) denyAccess(); },
      campaignId: tenant.id, ownerTenant: tenant.access?.tenantId, signedIn: !!who, readOnly,
      onRequestPir: who && tenant.access && !readOnly ? cptid => {
        if (!current(renderTicket)) return;
        const person = tenant.constituents?.find(p => p.cptid === cptid && p.recordKey && !p.excluded);
        if (!person) { setMsg("Save a current eligible prospect before preparing a PIR intake."); return; }
        setPirTarget({ tenantId: tenant.access!.tenantId, campaignId: tenant.id, cptid, recordKey: person.recordKey!, nonce: Date.now() });
        setSetupOpen(false);
      } : undefined,
    },
  } : null), [tenant, who, renderEpoch]); // A same-record reselect changes scope even when tenant identity is unchanged.

  const salesEntry = {auth:!entryReady?"loading":who?"signedIn":"signedOut",
    hasSavedCampaign:recoveredPersistedWork,hasInvitation:!!inviteToken,previewStarted:entryDismissed} as const;
  const showSales=shouldShowLaunchSales(salesEntry);
  function revealEntry(target:"account"|"preview") {
    entryFocus.current=target;setEntryDismissed(true);setManagementOpen(true);
  }
  useEffect(()=>{
    if(showSales || !entryFocus.current)return;
    const id=entryFocus.current==="account"?"campaign-account-email":"launch-organization";
    document.getElementById(id)?.focus();entryFocus.current=null;
  },[showSales,managementOpen]);

  return (
    <div className="min-h-screen bg-[rgb(var(--paper))] pb-24 text-[rgb(var(--ink))]">
      <header className="border-b border-[rgb(var(--line))] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex shrink-0 items-center gap-3">
            <Image src="/brand/catapult-launch.png" alt="Catapult Launch" width={1035} height={307} priority className="h-auto w-36 sm:w-44" />
            <span className="hidden text-xs text-[rgb(var(--ink))]/55 md:inline">Preview · live screening off</span>
          </div>
          {!showSales&&<h1 className="sr-only">Catapult Launch campaign dashboard</h1>}
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">
      {who&&campaigns.length>0&&<label className="flex min-w-0 items-center gap-2 text-xs">Campaign<select aria-label="Active campaign" className="w-full min-w-0 max-w-[18rem] rounded-md border border-[rgb(var(--line))] bg-white px-2 py-2 text-sm" value={tenant?JSON.stringify([tenant.access?.tenantId,tenant.id]):""} onChange={e=>{const [owner,id]=JSON.parse(e.target.value);const next=campaigns.find(c=>c.id===id&&c.access?.tenantId===owner);if(next){if(saveTimer.current)clearTimeout(saveTimer.current);clearActive();loaded(next);void checkAccess(next);}}}>{!tenant&&<option value="">Choose campaign</option>}{campaigns.map(c=><option key={`${c.access?.tenantId}/${c.id}`} value={JSON.stringify([c.access?.tenantId,c.id])}>{c.name} · {c.access?.role}</option>)}</select><button className="shrink-0 underline" onClick={()=>{reset();}}>New campaign</button></label>}
          {tenant&&!readOnly&&<div className="flex flex-wrap items-center gap-3"><button className="rounded px-4 py-2 text-white" style={{ background: NAVY }} onClick={() => setSetupOpen(!setupOpen)}>{setupOpen ? "Hide setup" : tenant.info?.setup?.completed ? "Edit campaign setup" : "Complete campaign setup"}</button></div>}

            {tenant && <button type="button" aria-expanded={managementOpen} aria-controls="launch-settings" className="rounded-md border border-[rgb(var(--line))] bg-white px-3 py-2 text-sm font-medium hover:border-[rgb(var(--brass))]" onClick={()=>setManagementOpen(!managementOpen)}>{managementOpen ? "Close settings" : "Settings & account"}</button>}
          </div>
        </div>
        {msg && <p role="status" className="mx-auto max-w-7xl px-6 pb-3 text-xs text-[rgb(var(--ink))]/70">{msg}</p>}
      </header>
      {(inviteToken || recovery && !readOnly) && <div className="mx-auto max-w-7xl space-y-3 px-6 py-4">
      {inviteToken&&<section className="rounded-lg border bg-amber-50 p-4 text-sm space-y-2"><h2 className="font-semibold">Private campaign invitation</h2><p>Sign in or create an account with the intended recipient’s email, then accept. Only that account email and this private one-use link can redeem access. Keep this link private. Verify your account email before accepting.</p>{who&&<button className="rounded border bg-white p-2" onClick={()=>void acceptInvite()}>Accept campaign invitation as {who}</button>}<button className="ml-3 underline" onClick={()=>setInviteToken("")}>Dismiss invitation</button></section>}
      {recovery && !readOnly && <section role="status" className="bg-amber-50 p-4 text-sm space-x-3"><span>A different browser copy of this campaign was retained, possibly from an unconfirmed save. The saved account version is displayed. Review before restoring.</span><button className="underline" onClick={() => { commit({...recovery,access:tenant?.access}); setRecovery(null); }}>Restore browser copy</button><button className="underline" onClick={() => { setRecovery(null); if (tenant) remember(tenant); }}>Keep account version</button></section>}

      </div>}
      {showSales ? <CampaignLaunchSales entry={salesEntry} onStartPreview={()=>revealEntry("preview")} onSignIn={()=>revealEntry("account")} /> : <>
      <section id="launch-settings" aria-label="Launch settings and account" hidden={!!tenant && !managementOpen} className="mx-auto max-w-7xl space-y-4 px-6 py-5">
        <details className="text-sm text-[rgb(var(--ink))]/70"><summary className="cursor-pointer font-medium">About this preview</summary><p className="mt-2 max-w-prose">Start guided setup or import a constituent file. Uploading does not run DonorSearch or invent ratings. Charts may use existing supplied/reviewed evidence and explicit staff decisions; unreviewed legacy placements are labeled. Live screening is off. Original files stay private; signed-in changes save to your account. Ask CAT processes bounded campaign context, not the original source files. Historical fictitious ratings remain labeled sample and are not approved screening.</p></details>
      <section id="campaign-account" className="rounded-lg border bg-white p-4 text-sm flex flex-wrap items-center gap-3">
        {who ? (<><span>Signed in as <b>{who}</b></span>{tenant && !readOnly && <button className="rounded px-3 py-1 text-white" style={{ background: NAVY }} onClick={() => saveRemote()}>Save campaign</button>}<button className="underline text-gray-500" onClick={signOut}>Sign out</button></>) : (<>
          <input id="campaign-account-email" aria-label="Account email" className="border rounded px-2 py-1" placeholder="Email" value={em} onChange={(e) => setEm(e.target.value)} />
          <input className="border rounded px-2 py-1" type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <button className="rounded px-3 py-1 text-white" style={{ background: NAVY }} onClick={signIn}>Sign in</button>
          <button className="rounded px-3 py-1 border" onClick={register}>Create account</button>
          <a className="underline" href="/campaign-platform-preview/account">Verify account email or reset password</a>
          <span className="text-gray-500">Create an account (password 10+ characters) or sign in to save and reopen campaigns. Without signing in, data stays in this browser.</span></>)}
      </section>
        {tenant && <>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2"><h2 data-campaign-title className="font-display text-xl">{tenant.name}</h2>
              {!readOnly&&<button className="text-xs underline text-gray-500" onClick={async () => { const n = window.prompt("Campaign title", tenant.name); if (!n || !n.trim()) return; const t = { ...tenant, name: n.trim().slice(0, 120), info: withInfo({ ...tenant.info, orgName: n.trim().slice(0, 120) }) }; commit(t); }}>Rename</button>}</div>
            <button onClick={reset} className="text-sm underline text-gray-500">Start over</button>
          </div>
          {allowRefresh && !readOnly && <section className="rounded-lg border bg-white p-4 space-y-3">
            <button className="underline text-sm" onClick={() => { if (refreshOpen) clearRefresh(); else setRefreshOpen(true); }}>{refreshOpen ? "Cancel file refresh" : "Refresh this campaign from a constituent file"}</button>
            {refreshOpen && <>
              <p className="text-sm text-gray-600">Review before applying. Matching Prospect IDs update imported facts. Missing people stay; manual assignments, asks, stages, notes and people are protected. Missing optional facts and existing solicitation exclusions stay. No screening runs during refresh. New people remain unrated.</p>
              <UploadStep key={`refresh:${who}/${tenant.access?.tenantId}/${tenant.id}/${tenant.access?.role}`} title="Refresh constituent file" fields={GIFT_FIELDS} table={rt} setTable={setRefreshTable} map={rm} setMap={setRefreshMap} sample={SAMPLE_GIFTS_CSV} sampleName="sample-constituents.csv" />
              <label className="flex gap-2 text-sm"><input type="checkbox" checked={nameFallback} onChange={(e) => setNameFallback(e.target.checked)} />Allow exact name fallback when a Prospect ID is missing (after checking names)</label>
              {refresh?.error && <p role="alert" className="text-sm text-red-700">{refresh.error}</p>}
              {refresh?.review && <div className="text-sm space-y-2" aria-live="polite">
                <p>{refresh.review.matched} matched · {refresh.review.added} new · {refresh.review.retained} absent from file, retained · {refresh.review.renamed} renamed · {refresh.review.nameMatches} matched by name</p>
                {!refresh.review.giftsProvided && <strong>No campaign-amount column mapped: all existing gifts stay unchanged.</strong>}
                {profileReview}
                <CampaignReconciliation review={refresh.review} onChoice={(id, choice) => setReconciliationChoices(x => ({ ...x, [id]: choice }))} />
                <button disabled={refreshBlocked} className="rounded px-4 py-2 text-white disabled:opacity-40" style={{ background: NAVY }} onClick={applyReviewedRefresh}>Apply reviewed refresh</button>
              </div>}
            </>}
          </section>}
          {tenant.access&&who&&<CampaignTeam key={`${tenant.access.tenantId}/${tenant.id}/${tenant.access.role}`} campaign={{tenantId:tenant.access.tenantId,id:tenant.id}} role={tenant.access.role} onDenied={()=>{if(current(renderTicket))denyAccess();}}/>}
          <div className="flex items-center gap-4 text-xs text-gray-500">
            <button className="underline" onClick={async () => { try{const recheck=await authorizeCampaignDownload();const text=enrichedCsv(tenant);await recheck();download("enriched-constituents.csv",text);}catch{if(current(renderTicket))setMsg("Download blocked: could not confirm access.");} }}>Download enriched file</button>
            <span>No real screening runs on upload. Existing sample ratings are fictitious, not reviewed evidence. PIR intake remains saved / not sent; live ordering is off.</span>
          </div>
        </>}
      </section>
      {!tenant || !dash ? <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        <>
          <section className="rounded-lg border bg-white p-5 grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Organization<input id="launch-organization" className="mt-1 w-full border rounded px-2 py-1" value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="text-sm">Campaign goal ($100,000 to $500,000,000)<input type="number" className="mt-1 w-full border rounded px-2 py-1" value={goal} onChange={(e) => setGoal(Number(e.target.value))} /></label>
          </section>
          <UploadStep title="Optional constituent file (you can upload during setup or later)" fields={GIFT_FIELDS} table={gt} setTable={setGt} map={gm} setMap={setGm} sample={SAMPLE_GIFTS_CSV} sampleName="sample-constituents.csv" />
          {problems.length > 0 && <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded p-3"><p className="font-medium">Some rows were skipped:</p><ul className="list-disc pl-5">{problems.map((p) => <li key={p}>{p}</li>)}</ul></div>}
          <button disabled={(!!gt && !giftsReady) || !goalOk || !!progress} onClick={create} className="rounded px-5 py-2 text-white disabled:opacity-40" style={{ background: NAVY }}>{gt ? "Create campaign with this donor file (no screening)" : "Create campaign & start setup (no donor file yet)"}</button>
        </>

      </main> : initialOwnershipPending ? <main className="mx-auto max-w-7xl px-6 py-8">
        <section aria-label="Initial campaign save" className="space-y-3 rounded-xl border border-[rgb(var(--line))] bg-white p-5">
          <h2 className="font-display text-xl">Confirming your new campaign</h2>
          <p className="text-sm">Setup becomes editable after your campaign has saved and its administrator access is confirmed. This prevents the initial account reload from replacing a logo or other early changes.</p>
          <p role="status" className="text-sm">{msg || "Waiting for the initial account save."}</p>
          <button className="rounded-md border border-[rgb(var(--navy))] px-3 py-2 text-sm font-semibold disabled:opacity-40" disabled={msg==="Saving changes to your account…"} onClick={()=>void saveRemote(tenant)}>
            {msg==="Saving changes to your account…" ? "Saving new campaign…" : "Retry same campaign save"}
          </button>
          <p className="text-xs text-[rgb(var(--ink))]/60">A retry keeps the same campaign ID. Your browser copy is retained for retryable network or server errors. Session expiry or access denial clears the active campaign for security; sign in again and, if needed, upload your original file again.</p>
        </section>
      </main> : (<>
          {tenant.reconciliation?.entries.some(e => e.choice === "manual") && <p role="status" className="mx-auto max-w-7xl px-6 py-3 text-sm text-amber-900">Money reconciliation HELD / UNRESOLVED for {tenant.reconciliation.entries.filter(e => e.choice === "manual").map(e => e.name).join(", ")}. Saved money is unchanged. Review the source ledger, correct the file, and refresh with an explicit decision.</p>}
          <CampaignOpportunities key={`opportunities:${JSON.stringify([who,tenant.access?.tenantId,tenant.id,tenant.access?.role])}`} campaign={tenant} readOnly={readOnly} onChange={commit} />
          <CampaignImportData key={`source:${JSON.stringify([who,tenant.access?.tenantId,tenant.id,tenant.access?.role])}`} campaign={tenant} readOnly={readOnly} saving={!!who&&/saving/i.test(msg)} onChange={commit} />
          {who&&tenant.access&&<CampaignScreeningPanel key={`screening:${JSON.stringify([who,tenant.access.tenantId,tenant.id,tenant.access.role])}`} campaign={tenant}
            onDenied={()=>{if(current(renderTicket))denyAccess();}}
            onReviewed={()=>{if(current(renderTicket))void reloadCampaigns({id:tenant.id,tenantId:tenant.access!.tenantId},renderTicket,"Reviewed screening saved. Campaign reloaded.");}} />}
          {who&&tenant.access&&<CampaignServicesPanel key={`services:${JSON.stringify([who,tenant.access.tenantId,tenant.id,tenant.access.role,accessEpoch])}`} campaign={tenant}
            pirTarget={pirTarget}
            onDenied={()=>{if(current(renderTicket))denyAccess();}} />}
          {setupOpen && !readOnly ? <main className="mx-auto max-w-7xl px-6 py-8"><CampaignOnboarding key={tenant.id} tenant={tenant} onChange={commit} onClose={() => setSetupOpen(false)} saveStatus={msg || (who ? "Campaign loaded from your account. Changes save automatically." : "Changes are kept in this browser. Sign in to save to your account.")} onRetry={() => { remember(tenant); void saveRemote(tenant); }} donorUpload={allowRefresh ? <section className="mt-5 border-t pt-4 space-y-3"><h3 className="font-semibold">Donor file (optional)</h3><p className="text-sm">Review matching before applying. Existing IDs, manual edits and notes stay protected. Uploading never counts the setup funding figures as extra gifts.</p><UploadStep title="Upload / map donor file" fields={GIFT_FIELDS} table={rt} setTable={setRefreshTable} map={rm} setMap={setRefreshMap} sample={SAMPLE_GIFTS_CSV} sampleName="sample-constituents.csv" />{refresh?.error && <p role="alert" className="text-red-700">{refresh.error}</p>}{refresh?.review && <div className="text-sm"><p>{refresh.review.matched} matched · {refresh.review.added} new · {refresh.review.retained} absent retained.</p>{profileReview}<CampaignReconciliation review={refresh.review} onChoice={(id, choice) => setReconciliationChoices(x => ({ ...x, [id]: choice }))} /><button disabled={refreshBlocked} className="underline disabled:opacity-40" onClick={applyReviewedRefresh}>Apply reviewed donor file</button></div>}</section> : undefined} /></main> : <DemoDataDashboard key={JSON.stringify([who,tenant.access?.tenantId,tenant.id,tenant.access?.role])} data={data!} />}
      </>)}
      </>}
      <CampaignEdge onSignInRequested={()=>revealEntry("account")} key={accessEpoch} accountKey={who} campaignId={tenant?.id} ownerTenant={tenant?.access?.tenantId} onDenied={()=>{if(current(renderTicket))denyAccess();}} />
      <footer className="mx-auto max-w-7xl border-t px-6 py-6 text-center text-xs text-[rgb(var(--ink))]/60">Powered by <a className="underline" href="https://catapultfr.com" target="_blank" rel="noreferrer">Catapult Launch · catapultfr.com</a></footer>
      <SiteFooter privatePortal />
    </div>
  );
}
