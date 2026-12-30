"use client";
import { useEffect, useRef, useState } from "react";
import { authorizeCampaignDownload } from "@/lib/campaign-platform/client-access";
type Review = { id: string; sha256: string; sourceDigest: string; sourceCurrent: boolean; withdrawal: unknown };
type Claim = { id: string; host: string; kind: "managed" | "client"; state: "claimed" | "published" | "withdrawn"; snapshotId: string | null };
type History = { enabled: boolean; revision: number | null; claims: Claim[]; receipts: { requestId: string; op: string }[] };
type Props = { campaignId?: string; ownerTenant?: string; administrator?: boolean; scopeKey?: string; source: object; snapshots: Review[]; onDenied?: () => void };
const button = "rounded-md border border-[rgb(var(--navy))] px-3 py-2 text-sm font-semibold disabled:opacity-40";
const input = "mt-1 block w-full min-w-0 rounded-md border border-[rgb(var(--line))] bg-white p-2 text-sm";
const id = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, "0")).join("");
export function CampaignHostingControls(props: Props) {
  const [history, setHistory] = useState<History | null>(null), [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Public hosting is not enabled until Catapult verifies the address and approves this release.");
  const [kind, setKind] = useState("managed"), [value, setValue] = useState(""), [claimId, setClaim] = useState(""), [reviewId, setReview] = useState("");
  const [confirmed, setConfirmed] = useState(false), [reason, setReason] = useState("");
  const latest = useRef(props); latest.current = props;
  const generation = useRef(0), mounted = useRef(true), locking = useRef(false);
  const pending = useRef(new Map<string, { body: Record<string, unknown>; source: object }>());
  const scope = `${props.ownerTenant}/${props.campaignId}`, ticketScope = `${scope}/${props.scopeKey}`;
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; generation.current++; }; }, []);
  useEffect(() => {
    generation.current++; locking.current = false; setBusy(false); setHistory(null); setClaim(""); setReview(""); setConfirmed(false);
    setMessage("Reload hosting history for the current saved campaign. Nothing is published automatically.");
  }, [props.source, ticketScope]);
  const permitted = props.administrator === true && !!props.ownerTenant && !!props.campaignId;
  const claim = history?.claims.find(q => q.id === claimId), review = props.snapshots.find(q => q.id === reviewId);
  async function run(command: Record<string, unknown>, retry = false) {
    if (!permitted || locking.current) return;
    const captured = props, ticket = ++generation.current, original = pending.current.get(scope);
    const current = () => mounted.current && generation.current === ticket && latest.current.source === captured.source &&
      latest.current.scopeKey === captured.scopeKey && latest.current.campaignId === captured.campaignId &&
      latest.current.ownerTenant === captured.ownerTenant && latest.current.administrator === true;
    const body = retry ? original?.body : { ...command, ref: { tenantId: props.ownerTenant, id: props.campaignId } };
    if (!body || retry && original?.source !== props.source) { setMessage("Source changed. Reload and reconcile the earlier operation before retrying."); return; }
    const mutate = body.op !== "list";
    if (mutate && original && !retry) { setMessage("An outcome is unconfirmed. Reload history before another change."); return; }
    locking.current = true; setBusy(true);
    let dispatched = false;
    try {
      const lease = await authorizeCampaignDownload(); if (!current()) return;
      if (mutate && !retry) pending.current.set(scope, { body, source: props.source });
      async function call(payload: Record<string, unknown>) {
        dispatched = true;
        const response = await fetch("/api/campaign-platform/hosting", { method: "POST", cache: "no-store",
          headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
        const result = await response.json(); if (!current()) return null;
        if (response.status === 401 || response.status === 403) {
          setHistory(null); captured.onDenied?.();
          throw Error("Administrator access changed. Private hosting details cleared.");
        }
        if (!response.ok) {
          // Never discard mutation identity on an error, including a denial
          // after commit. Reconcile durable receipts before another mutation.
          throw Error(typeof result.error === "string" ? result.error : "Hosting outcome could not be confirmed.");
        }
        return result;
      }
      const result = await call(body); if (!current() || !result) return;
      await lease(); if (!current()) return;
      const list: History | null = mutate ? await call({ op: "list", ref: body.ref }) : result;
      if (!current() || !list) return;
      await lease(); if (!current()) return;
      setHistory(list); setConfirmed(false);
      const held = pending.current.get(scope);
      if (held && list.receipts.some(q => q.requestId === held.body.requestId)) pending.current.delete(scope);
      if (!mutate) setMessage(!list.enabled ? "Public hosting is off. Private reviews remain available. No address was reserved or published." :
        pending.current.has(scope) ? "History loaded. The earlier request has no confirmed receipt yet. Reconcile it before another change." : "Hosting history loaded.");
      else setMessage(body.op === "claim" ? "Exact address claim saved. Verification and publication are separate." :
        body.op === "withdraw" ? "This host was unpublished permanently. Its name stays reserved and cannot be reopened." :
        body.op === "rollback" ? "Public pointer restored to the exact retained review. Private campaign edits were not changed." : "The exact reviewed page was published.");
    } catch (error) {
      if (current()) setMessage(`${error instanceof Error ? error.message : "Hosting outcome could not be confirmed."}${mutate && dispatched ? " Reload history and reconcile the original request before retrying. No automatic retry was sent." : ""}`);
    } finally { if (current()) { locking.current = false; setBusy(false); } }
  }
  if (!permitted) return null;
  const ready = history?.enabled === true && history.revision !== null;
  const selected = claim && claim.state !== "withdrawn" && review && !review.withdrawal;
  const held = pending.current.get(scope);
  return <section aria-label="Public campaign hosting" className="space-y-3 border-t border-[rgb(var(--line))] pt-4">
    <h4 className="font-semibold">Public website hosting</h4>
    <p className="text-sm">Private previews do not publish. Public hosting needs a verified exact address, current Catapult approval and a reviewed saved page. Giving links open the client&apos;s own giving portal.</p>
    <p role="status" className="text-sm">{message}</p>
    <button className={button} type="button" disabled={busy} onClick={() => void run({ op: "list" })}>Load hosting history</button>
    {held && <div className="space-y-2 text-sm"><p>Unconfirmed request: {String(held.body.requestId)}. Keep this identity while reviewing saved receipts.</p>
      <button className={button} type="button" disabled={busy || held.source !== props.source} onClick={() => void run({}, true)}>Retry exact hosting request</button>
      <button className={`${button} ml-2`} type="button" disabled={busy || !history} onClick={() => {
        if (window.confirm("Confirm that you reconciled the original request against saved hosting history. Clearing this local retry does not cancel or undo an operation.")) {
          pending.current.delete(scope); setMessage("Local retry cleared after reconciliation. Saved hosting is unchanged.");
        }
      }}>Clear local retry after reconciliation</button></div>}
    {ready && <fieldset className="space-y-3" disabled={busy || !!held}>
      <legend className="font-semibold">Claim an exact address</legend>
      <label className="block text-sm">Address type<select className={input} value={kind} onChange={e => { setKind(e.target.value); setValue(""); }}><option value="managed">Catapult-managed address</option><option value="client">Client-owned domain</option></select></label>
      <label className="block text-sm">{kind === "managed" ? "Campaign name, without the domain" : "Exact client-owned hostname"}<input className={input} value={value} maxLength={253} onChange={e => setValue(e.target.value)} /></label>
      {kind === "managed" && <p className="text-sm">{value || "clientname"}.campaigns.catapultfr.com</p>}
      <button className={button} type="button" disabled={!value.trim()} onClick={() => void run({ op: "claim", kind, value, requestId: id(), expectedRevision: history.revision })}>Claim address</button>
      <label className="block text-sm">Claimed address<select className={input} value={claimId} onChange={e => { setClaim(e.target.value); setConfirmed(false); }}><option value="">Choose an address</option>{history.claims.map(q => <option key={q.id} value={q.id}>{q.host} · {q.state}</option>)}</select></label>
      <label className="block text-sm">Retained reviewed page<select className={input} value={reviewId} onChange={e => { setReview(e.target.value); setConfirmed(false); }}><option value="">Choose a saved review</option>{props.snapshots.filter(q => !q.withdrawal).map(q => <option key={q.id} value={q.id}>{q.sha256.slice(0, 12)} · {q.sourceCurrent ? "current saved source" : "earlier saved review"}</option>)}</select></label>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />I reviewed the exact selected page, photos, giving link and address. This action changes the public site.</label>
      <div className="flex flex-wrap gap-2">
        <button className={button} type="button" disabled={!selected || !review.sourceCurrent || !confirmed} onClick={() => selected && void run({ op: "publish", host: claim.host, claimId: claim.id, snapshotId: review.id, sha256: review.sha256, sourceDigest: review.sourceDigest, requestId: id(), expectedRevision: history.revision })}>Publish reviewed page</button>
        <button className={button} type="button" disabled={!selected || claim.state !== "published" || !confirmed} onClick={() => selected && void run({ op: "rollback", host: claim.host, claimId: claim.id, snapshotId: review.id, sha256: review.sha256, sourceDigest: review.sourceDigest, requestId: id(), expectedRevision: history.revision })}>Restore selected review publicly</button>
      </div>
      <p className="text-sm">Unpublish is permanent for this hostname. It retains the name and history. It cannot recall pages already received or be undone by restoring a review.</p>
      <label className="block text-sm">Reason for permanent unpublish<input className={input} value={reason} maxLength={300} onChange={e => setReason(e.target.value)} /></label>
      <button className={button} type="button" disabled={!claim || claim.state === "withdrawn" || !reason.trim()} onClick={() => {
        if (claim && window.confirm(`Permanently unpublish ${claim.host}? This hostname cannot be reopened.`))
          void run({ op: "withdraw", host: claim.host, claimId: claim.id, reason: reason.trim(), requestId: id(), expectedRevision: history.revision });
      }}>Permanently unpublish host</button>
    </fieldset>}
  </section>;
}
