"use client";

// Slice 1 of the DIY campaign platform: upload -> map fields -> preview -> generated dashboard (gift chart + GC2P).
// Browser copy plus signed-in account persistence; assistant context is processed server-side.
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { formatDollars } from "@/lib/gift-chart";
import {
  GIFT_FIELDS, SAMPLE_GIFTS_CSV, TEMPLATE_CSV, autoMap, buildDashboard, buildGifts, buildProspects, readTable,
  type FieldMap, type TenantRecord,
} from "@/lib/campaign-platform/tenant";
import { CampaignEdge } from "@/components/campaign-assistant";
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
  const [tenant, setTenant] = useState<TenantRecord | null>(null);
  const [refreshOpen, setRefreshOpen] = useState(false);
  const [rt, setRt] = useState<Table>(null);
  const [rm, setRm] = useState<FieldMap>({});
  const [nameFallback, setNameFallback] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  const [who, setWho] = useState<string | null>(null); const [em, setEm] = useState(""); const [pw, setPw] = useState(""); const [msg, setMsg] = useState("");
  useEffect(() => { fetch("/api/campaign-platform/login").then((r) => r.json()).then(async (j) => {
    setWho(j.email ?? null);
    if (j.email) { const c = await fetch("/api/campaign-platform/campaigns").then((r) => r.json()); if (c.campaigns?.[0]) setTenant(c.campaigns[0]); }
  }).catch(() => {}); }, []);
  async function signIn() {
    const r = await fetch("/api/campaign-platform/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: em, password: pw }) });
    const j = await r.json(); if (!r.ok) { setMsg(j.error ?? "Sign-in failed"); return; }
    setWho(j.email); setPw(""); setMsg(""); clearRefresh();
    const c = await fetch("/api/campaign-platform/campaigns").then((x) => x.json()).catch(() => ({}));
    if (c.campaigns?.[0]) setTenant(c.campaigns[0]); else { setTenant(null); localStorage.removeItem(KEY); setMsg(c.error ? `Could not load saved campaigns: ${c.error}` : "No saved campaign on this account yet. Create one below and it will save automatically."); }
  }
  async function register() {
    const r = await fetch("/api/campaign-platform/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: em, password: pw }) });
    const j = await r.json(); if (!r.ok) { setMsg(j.error ?? "Could not create account"); return; }
    setWho(j.email); setPw(""); setMsg("Account created. Upload your file to build your first campaign.");
  }
  async function signOut() { clearRefresh(); await fetch("/api/campaign-platform/login", { method: "DELETE" }); setWho(null); setTenant(null); setGt(null); setMsg(""); localStorage.removeItem(KEY); }
  async function saveRemote(t: TenantRecord | null = tenant, auto = false) {
    if (!t) return false;
    try {
      const r = await fetch("/api/campaign-platform/campaigns", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(t) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? (auto ? "Saved to your account automatically" : "Saved to your account") : `Save failed: ${j.error ?? r.status}. Your data is still in this browser.`);
      return r.ok;
    } catch { setMsg("Save failed (network). Your data is still in this browser."); return false; }
  }
  useEffect(() => { try { const s = localStorage.getItem(KEY); if (s) setTenant(JSON.parse(s)); } catch {} }, []);

  const giftsReady = !!gt && GIFT_FIELDS.every((f) => !f.required || gm[f.key] >= 0);
  const goalOk = goal >= 100_000 && goal <= 500_000_000;

  async function create() {
    if (!gt) return;
    const g = buildGifts(gt.rows, gm);
    setProblems(g.problems.slice(0, 8));
    if (!g.constituents.length) return;
    const base: TenantRecord = { id: `t-${Date.now()}`, name: name.trim() || "My campaign", goal, createdAt: new Date().toISOString(), gifts: g.gifts, prospects: [], constituents: g.constituents };
    // Sample DonorSearch results only (fictitious). Live searches arrive with the server-side queue.
    const t = withIdentities(await enrichTenant(base, sampleProvider, (d, n) => setProgress([d, n])));
    setProgress(null); localStorage.setItem(KEY, JSON.stringify(t)); setTenant(t);
    if (who) await saveRemote(t, true);
  }
  function reset() { clearRefresh(); localStorage.removeItem(KEY); setTenant(null); setGt(null); setProblems([]); }

  const refresh = useMemo(() => {
    if (!tenant || !rt) return null;
    try { return { review: reviewRefresh(tenant, rt.rows, rm, nameFallback), error: "" }; }
    catch (e) { return { review: null, error: (e as Error).message }; }
  }, [tenant, rt, rm, nameFallback]);
  const clearRefresh = () => { setRefreshOpen(false); setRt(null); setRm({}); setNameFallback(false); };
  const dash = useMemo(() => (tenant ? buildDashboard(tenant) : null), [tenant]);
  // Every manual change updates the tenant record, keeps a browser copy, and saves to the signed-in account.
  const commit = (incoming: TenantRecord) => { const t = withIdentities(incoming); setTenant(t); try { localStorage.setItem(KEY, JSON.stringify(t)); } catch {} if (who) void saveRemote(t, true); };
  const data: DashboardData | null = useMemo(() => (tenant ? {
    org: tenant.name, campaign: "Campaign", asOf: new Date().toLocaleDateString("en-US"), goal: tenant.goal, donors: tenantToDonors(tenant),
    tenant: {
      onAssign: (id, patch) => commit(applyEdit(tenant, id, patch)), onNotes: (id, notes) => commit(applyNotes(tenant, id, notes)),
      info: withInfo({ orgName: tenant.name, ...tenant.info }), raised: dash?.raised ?? 0, onInfo: (i) => commit({ ...tenant, info: i }), onGoal: (g) => commit({ ...tenant, goal: g }),
      onAddPerson: (n, x) => commit(addPerson(tenant, n, x)), onAddGift: (d, a, k, dt) => commit(addGift(tenant, d, a, k, dt)),
      campaignId: tenant.id, signedIn: !!who,
    },
  } : null), [tenant, who]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="mx-auto max-w-5xl p-6 pb-24 space-y-6" style={{ color: NAVY }}>
      <header className="space-y-3 bg-white p-5">
        <Image src="/brand/catapult-launch.png" alt="Catapult Launch" width={1035} height={307} priority className="h-auto w-[min(100%,22rem)]" />
        <p className="text-xs uppercase tracking-widest" style={{ color: GOLD }}>Internal preview · sample data only</p>
        <h1 className="sr-only">Catapult Launch campaign dashboard</h1>
        <p className="text-gray-600 text-sm">Upload one constituent file. The platform adds DonorSearch ratings (sample results in this preview), then builds the campaign dashboard, gift chart and Gift Chart to Prospects from that file. A browser copy is kept locally. Signed-in changes save to your account; Ask Edge sends your campaign context for AI processing.</p>
      </header>

      <section id="campaign-account" className="rounded-lg border bg-white p-4 text-sm flex flex-wrap items-center gap-3">
        {who ? (<><span>Signed in as <b>{who}</b></span>{tenant && <button className="rounded px-3 py-1 text-white" style={{ background: NAVY }} onClick={() => saveRemote()}>Save campaign</button>}<button className="underline text-gray-500" onClick={signOut}>Sign out</button></>) : (<>
          <input id="campaign-account-email" aria-label="Account email" className="border rounded px-2 py-1" placeholder="Email" value={em} onChange={(e) => setEm(e.target.value)} />
          <input className="border rounded px-2 py-1" type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <button className="rounded px-3 py-1 text-white" style={{ background: NAVY }} onClick={signIn}>Sign in</button>
          <button className="rounded px-3 py-1 border" onClick={register}>Create account</button>
          <span className="text-gray-500">Create an account (password 10+ characters) or sign in to save and reopen campaigns. Without signing in, data stays in this browser.</span></>)}
        {msg && <span className="text-gray-600">{msg}</span>}
      </section>

      {!tenant || !dash ? (
        <>
          <section className="rounded-lg border bg-white p-5 grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Organization<input className="mt-1 w-full border rounded px-2 py-1" value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="text-sm">Campaign goal ($100,000 to $500,000,000)<input type="number" className="mt-1 w-full border rounded px-2 py-1" value={goal} onChange={(e) => setGoal(Number(e.target.value))} /></label>
          </section>
          <UploadStep title="1. Constituent file (your donors and constituents, with or without gifts)" fields={GIFT_FIELDS} table={gt} setTable={setGt} map={gm} setMap={setGm} sample={SAMPLE_GIFTS_CSV} sampleName="sample-constituents.csv" />
          {problems.length > 0 && <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded p-3"><p className="font-medium">Some rows were skipped:</p><ul className="list-disc pl-5">{problems.map((p) => <li key={p}>{p}</li>)}</ul></div>}
          <button disabled={!giftsReady || !goalOk || !!progress} onClick={create} className="rounded px-5 py-2 text-white disabled:opacity-40" style={{ background: NAVY }}>{progress ? `Adding ratings ${progress[0]} of ${progress[1]}` : "Add ratings and create my dashboard"}</button>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2"><h2 className="text-2xl font-semibold">{tenant.name}</h2>
              <button className="text-xs underline text-gray-500" onClick={async () => { const n = window.prompt("Campaign title", tenant.name); if (!n || !n.trim()) return; const t = { ...tenant, name: n.trim().slice(0, 120) }; setTenant(t); localStorage.setItem(KEY, JSON.stringify(t)); if (who) await saveRemote(t); }}>Rename</button></div>
            <button onClick={reset} className="text-sm underline text-gray-500">Start over</button>
          </div>
          {allowRefresh && <section className="rounded-lg border bg-white p-4 space-y-3">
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
          <DemoDataDashboard data={data!} />
          <div className="flex items-center gap-4 text-xs text-gray-500">
            <button className="underline" onClick={() => download("enriched-constituents.csv", enrichedCsv(tenant))}>Download enriched file</button>
            <span>Ratings in this preview are fictitious samples. PIR ordering from this screen comes in a later step.</span>
          </div>
        </>
      )}
      <CampaignEdge accountKey={who} campaignId={tenant?.id} />
    </main>
  );
}
