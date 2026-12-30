"use client";
import { useEffect, useRef, useState } from "react";
import { authorizeCampaignDownload } from "@/lib/campaign-platform/client-access";
import { CampaignHostingControls } from "@/components/campaign-hosting-controls";
import { isolatedWebsitePreview, validAddressPreference, type WebsiteAddressRequest, type WebsiteRehearsal } from "@/lib/campaign-platform/website-lifecycle";
type Snapshot = { id: string; sha256: string; sourceDigest: string; bytes: number; reviewedBy: string; reviewedAt: number; sourceCurrent: boolean; withdrawal: null | { by: string; at: number; reason: string } };
type History = { revision: number; snapshots: Snapshot[]; addresses: Omit<WebsiteAddressRequest, "requestId">[];
  rehearsals: (Omit<WebsiteRehearsal, "requestId"> & { sourceCurrent: boolean; withdrawn: boolean })[] };
type Preview = { sourceDigest: string; revision: number; artifact: { html: string; sha256: string; bytes: number }; source: object };
type Props = { campaignId?: string; ownerTenant?: string; administrator?: boolean; scopeKey?: string; source: object; onDenied?: () => void };
const button = "rounded-md border border-[rgb(var(--navy))] px-3 py-2 text-sm font-semibold disabled:opacity-40";
const input = "mt-1 block w-full min-w-0 max-w-full rounded-md border border-[rgb(var(--line))] bg-white p-2 text-sm";
const requestId = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, "0")).join("");
/** Private review/rehearsal owner, followed by separately gated public controls. */
export function CampaignWebsiteLifecycle(props: Props) {
  const { campaignId, ownerTenant, administrator, source } = props;
  const [history, setHistory] = useState<History | null>(null), [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("Load saved private history to begin. Public hosting is controlled separately below.");
  const [kind, setKind] = useState<WebsiteAddressRequest["kind"]>("catapult-managed"), [value, setValue] = useState("");
  const [address, setAddress] = useState(""), [snapshot, setSnapshot] = useState(""), [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false), [rehearsalConfirmed, setRehearsalConfirmed] = useState(false);
  const latest = useRef(props); latest.current = props;
  const epoch = useRef(0), alive = useRef(true);
  // Retain exact mutation identity after ambiguous network outcomes. Never blindly retry.
  const pending = useRef<{ body: Record<string, unknown>; source: object } | null>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; epoch.current++; }; }, []);
  useEffect(() => { epoch.current++; setBusy(false); setHistory(null); setPreview(null); setConfirmed(false); setRehearsalConfirmed(false); }, [source, props.scopeKey]);
  const permitted = !!campaignId && !!ownerTenant && administrator === true;
  const selected = history?.snapshots.find(s => s.id === snapshot);
  const currentPreview = preview?.source === source ? preview : null;
  async function run(command: Record<string, unknown>, retry = false) {
    if (!permitted || busy) return;
    if (pending.current && !retry && command.op !== "list") { setMessage("An earlier outcome is unconfirmed. Reload history and reconcile it before another mutation."); return; }
    const ticket = ++epoch.current, captured = latest.current;
    const current = () => alive.current && epoch.current === ticket && latest.current.scopeKey === captured.scopeKey &&
      latest.current.campaignId === campaignId && latest.current.ownerTenant === ownerTenant &&
      latest.current.administrator === true && latest.current.source === captured.source;
    const body = retry ? pending.current?.body : { ...command, ref: { tenantId: ownerTenant, id: campaignId } };
    if (!body || retry && pending.current?.source !== source) { setMessage("Source changed. Reload history and reconcile the earlier request; it was not retried."); return; }
    setBusy(true); setMessage("Confirming private campaign access…");
    const mutate = !["list", "preview"].includes(String(body.op));
    let dispatched = false;
    try {
      const recheck = await authorizeCampaignDownload();
      if (!current()) return;
      if (mutate && !retry) pending.current = { body, source };
      async function call(b: Record<string, unknown>) {
        dispatched = true;
        const r = await fetch("/api/campaign-platform/website-review", { method: "POST", cache: "no-store",
          headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
        const j = await r.json();
        if (!current()) return null;
        if (r.status === 401 || r.status === 403) {
          setHistory(null); setPreview(null); pending.current = null; captured.onDenied?.();
          throw Error("Campaign administrator access could not be confirmed. Private website data cleared.");
        }
        if (!r.ok) {
          // A server 5xx could follow a committed write; preserve its exact retry identity.
          if (r.status < 500) pending.current = null;
          throw Error(typeof j.error === "string" ? j.error : "Private operation failed. Reload history before retrying.");
        }
        return j;
      }
      const result = await call(body);
      if (!current() || !result) return;
      await recheck(); if (!current()) return;
      if (mutate) pending.current = null;
      if (body.op === "preview") {
        setPreview({ ...result, source }); setConfirmed(false);
        setMessage("Saved-page preview loaded. Review it before saving the exact private snapshot. Unsaved editor changes are not included.");
      } else {
        const list = body.op === "list" ? result : await call({ op: "list", ref: body.ref });
        if (!current() || !list) return;
        await recheck(); if (!current()) return;
        setHistory(list);
        if (body.op === "requestAddress") setAddress(result.id);
        if (body.op === "create") { setSnapshot(result.id); setPreview(null); setConfirmed(false); }
        setRehearsalConfirmed(false);
        setMessage(body.op === "list" ? "Private history loaded. Address verification and hosting eligibility remain pending." :
          body.op === "requestAddress" ? "Address request saved as PENDING, not reserved or verified." :
          body.op === "create" ? "Exact reviewed snapshot saved privately. Nothing was published." :
          body.op === "withdraw" ? "Private review withdrawn. Its rehearsals are closed; no public website was unpublished." :
          "Private publish rehearsal recorded. NOT PUBLIC. No URL, hosting entitlement or DNS was activated.");
      }
    } catch (e) {
      if (current()) {
        setPreview(null);
        setMessage(`${e instanceof Error ? e.message : "Private operation could not be confirmed."}${mutate && dispatched && pending.current ? " Outcome unconfirmed: reload history and use only the same-request retry if needed." : ""}`);
      }
    } finally { if (current()) setBusy(false); }
  }
  if (!permitted) return <section className="my-5 rounded-md border border-[rgb(var(--line))] p-4 text-sm"><h3 className="font-semibold">Website review &amp; publication</h3><p>Campaign administrators can review saved pages and prepare private publication rehearsals after signing in. Public publishing uses separately approved hosting controls.</p></section>;
  return <section aria-label="Private website lifecycle" className="my-5 min-w-0 space-y-4 rounded-md border border-[rgb(var(--line))] bg-[rgb(var(--paper))] p-4">
    <h3 className="font-display text-xl">Website review &amp; private publish rehearsal</h3>
    <p className="rounded-md border border-[rgb(var(--line))] bg-[rgb(var(--ground))] p-3 text-sm"><strong>NOT PUBLIC · Private review controls.</strong> This rehearsal saves private account records only. It does not purchase hosting, verify an address, reserve a name, change DNS or make any page publicly available. Separately approved public hosting controls are below.</p>
    <p role="status" className="text-sm">{message}</p>
    <button type="button" className={button} disabled={busy} onClick={() => void run({ op: "list" })}>Load / reload website history</button>
    {pending.current && <div className="space-y-2 text-sm"><p>Keep the original request identity while reconciling an unconfirmed outcome. Reload history first. A retry never changes its content and can refuse if the source, access or history changed.</p><button type="button" className={button} disabled={busy || pending.current.source !== source} onClick={() => void run({}, true)}>Retry exact unconfirmed request</button>{history && <button type="button" className={`${button} ml-2`} disabled={busy} onClick={() => { if (window.confirm("Confirm you reviewed saved history and reconciled the unconfirmed private operation. This only discards the local retry; it does not cancel, undo or delete any saved record.")) { pending.current = null; setMessage("Local retry cleared after your review. Saved history is unchanged; no operation was repeated or undone."); } }}>Clear local retry after reconciliation</button>}</div>}
    {history && <>
      <fieldset className="min-w-0 space-y-3 border-t border-[rgb(var(--line))] pt-4" disabled={busy}>
        <legend className="font-semibold">1. Request a preferred address · pending verification</legend>
        <label className="block text-sm">Address type<select className={input} value={kind} onChange={e => { setKind(e.target.value as typeof kind); setValue(""); }}><option value="catapult-managed">Catapult-managed campaign address</option><option value="client-domain">Client-owned domain</option></select></label>
        <label className="block text-sm">{kind === "catapult-managed" ? "Preferred campaign name (not a URL)" : "Client-owned hostname (no https:// or path)"}<input className={input} maxLength={kind === "catapult-managed" ? 63 : 253} value={value} placeholder={kind === "catapult-managed" ? "harbor-learning" : "campaign.your-organization.org"} onChange={e => setValue(e.target.value.toLowerCase())} /></label>
        <p className="text-xs">No availability check or reservation is performed. Catapult-managed base addresses require an operational namespace; client-owned domains require ownership verification and DNS configuration. Collision checks and paid hosting eligibility must be independently established before real publication.</p>
        <button type="button" className={button} disabled={busy || !validAddressPreference(kind, value)} onClick={() => void run({ op: "requestAddress", kind, value, requestId: requestId(), expectedRevision: history.revision })}>Save pending address request</button>
      </fieldset>
      <div className="space-y-3 border-t border-[rgb(var(--line))] pt-4">
        <h4 className="font-semibold">2. Review the account-saved page</h4>
        <p className="text-sm">Wait for campaign changes to save. This loads the actual saved page, not unsaved browser edits. External photos, fonts and links are blocked in this isolated preview; embedded approved client photos remain visible. The immutable original HTML/hash is retained separately from this safe display wrapper.</p>
        <button type="button" className={button} disabled={busy} onClick={() => void run({ op: "preview" })}>Load saved-page review preview</button>
        {currentPreview && <div className="space-y-3">
          <iframe title="Saved website review preview" sandbox="" referrerPolicy="no-referrer" srcDoc={isolatedWebsitePreview(currentPreview.artifact.html)} className="h-[520px] w-full rounded-md border border-[rgb(var(--line))]" />
          <p className="break-all text-xs">Original HTML SHA-256: {currentPreview.artifact.sha256} · {currentPreview.artifact.bytes.toLocaleString("en-US")} bytes</p>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" disabled={busy} checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />I reviewed this exact saved page, including story, photos and external giving link. Save it as a private snapshot only.</label>
          <button type="button" className={button} disabled={busy || !confirmed} onClick={() => void run({ op: "create", sourceDigest: currentPreview.sourceDigest, sha256: currentPreview.artifact.sha256, requestId: requestId(), expectedRevision: currentPreview.revision, confirmed: true })}>Save reviewed private snapshot</button>
        </div>}
      </div>
      <div className="space-y-3 border-t border-[rgb(var(--line))] pt-4">
        <h4 className="font-semibold">3. Private publish rehearsal · not public</h4>
        <label className="block text-sm">Reviewed snapshot<select className={input} disabled={busy} value={snapshot} onChange={e => { setSnapshot(e.target.value); setRehearsalConfirmed(false); }}><option value="">Choose a private review</option>{history.snapshots.map(s => <option key={s.id} value={s.id} disabled={!!s.withdrawal || !s.sourceCurrent}>{new Date(s.reviewedAt).toLocaleString("en-US")} · {s.sha256.slice(0, 12)}{s.withdrawal ? " · withdrawn" : !s.sourceCurrent ? " · stale" : " · current saved source"}</option>)}</select></label>
        <label className="block text-sm">Pending address request<select className={input} disabled={busy} value={address} onChange={e => { setAddress(e.target.value); setRehearsalConfirmed(false); }}><option value="">Choose a pending request</option>{history.addresses.map(a => <option key={a.id} value={a.id}>{a.kind === "catapult-managed" ? "Catapult name" : "Client domain"}: {a.value} · pending / not reserved</option>)}</select></label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" disabled={busy} checked={rehearsalConfirmed} onChange={e => setRehearsalConfirmed(e.target.checked)} />I understand this is a private simulation, not public publication or proof of hosting eligibility.</label>
        <button type="button" className={button} disabled={busy || !selected || !selected.sourceCurrent || !!selected.withdrawal || !address || !rehearsalConfirmed} onClick={() => selected && void run({ op: "rehearse", id: selected.id, sha256: selected.sha256, sourceDigest: selected.sourceDigest, addressRequestId: address, requestId: requestId(), expectedRevision: history.revision, confirmed: true })}>Simulate publish · private only</button>
      </div>
      <div className="space-y-3 border-t border-[rgb(var(--line))] pt-4">
        <h4 className="font-semibold">Private review history &amp; withdrawal</h4>
        {!history.snapshots.length && <p className="text-sm">No reviewed snapshots yet.</p>}
        {history.snapshots.map(s => <article key={s.id} className="space-y-2 rounded-md border border-[rgb(var(--line))] p-3 text-sm">
          <p className="break-all">Review {s.id} · {s.sha256.slice(0, 16)} · {s.bytes.toLocaleString("en-US")} bytes</p>
          <p>{s.reviewedBy} · {new Date(s.reviewedAt).toLocaleString("en-US")} · {s.sourceCurrent ? "Matches saved source" : "Saved source changed; review again"}</p>
          {s.withdrawal ? <p>Withdrawn privately by {s.withdrawal.by}: {s.withdrawal.reason}</p> : <button type="button" className="text-sm underline" disabled={busy} onClick={() => { setSnapshot(s.id); setReason(""); setRehearsalConfirmed(false); }}>Select this review for withdrawal</button>}
        </article>)}
        {selected && !selected.withdrawal && <div className="space-y-2"><p className="text-sm">Withdraw review {selected.id} and close its private rehearsals. The original artifact stays in history. This cannot unpublish a real website or retract downloads.</p><label className="block text-sm">Private withdrawal reason<input className={input} maxLength={300} value={reason} onChange={e => setReason(e.target.value)} /></label><button type="button" className={button} disabled={busy || !reason.trim()} onClick={() => void run({ op: "withdraw", id: selected.id, sha256: selected.sha256, reason: reason.trim(), expectedRevision: history.revision })}>Withdraw exact private review</button></div>}
        {history.rehearsals.map(r => <p key={r.id} className="break-words text-sm">Private rehearsal {r.id} · review {r.snapshotId} · {r.withdrawn ? "closed by private review withdrawal" : !r.sourceCurrent ? "source changed; not current" : "recorded privately"} · NOT PUBLIC</p>)}
      </div>
    </>}
    <CampaignHostingControls {...props} snapshots={history?.snapshots ?? []} />
  </section>;
}
