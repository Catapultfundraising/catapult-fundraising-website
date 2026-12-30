"use client";
import { useEffect, useRef, useState } from "react";
import type { TenantRecord } from "@/lib/campaign-platform/tenant";
import { LAUNCH_OFFER, launchDollars } from "@/lib/campaign-platform/sales-catalog";
/** Campaign-bound test flow only. No card inputs, live billing or recurring enrollment. */
export function CampaignTestCheckout({ campaign, onDenied }: { campaign: TenantRecord; onDenied: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Test checkout is disabled until an isolated sandbox is verified and separately approved.");
  const [row, setRow] = useState<{ id: string; state: string; url: string | null; entitlement: unknown } | null>(null);
  const requestId = useRef<string | null>(null), epoch = useRef(0);
  const scope = `${campaign.access?.tenantId}/${campaign.id}`;
  const current = useRef(scope);
  if (current.current !== scope) { current.current = scope; epoch.current++; }
  useEffect(() => { requestId.current = null; setRow(null); setBusy(false); return () => { epoch.current++; }; }, [scope]);
  if (campaign.access?.role !== "administrator") return null;
  async function run(op: "create" | "status" | "confirm" | "history") {
    const ticket = ++epoch.current, live = () => ticket === epoch.current && current.current === scope;
    if (op === "create" && !window.confirm("Open a TEST-ONLY hosted-card checkout for guided setup only? No monthly subscription, hosting, live payment or paid access is included.")) return;
    if (op === "create" && !requestId.current) return;
    setBusy(true);
    try {
      const response = await fetch("/api/campaign-platform/checkout", { method: "POST", cache: "no-store",
        headers: { "content-type": "application/json" }, body: JSON.stringify({ op,
          ref: { tenantId: campaign.access!.tenantId, id: campaign.id }, ...(op !== "history" ? { id: requestId.current } : {}),
          ...(op === "create" ? { remoteTraining: false, confirmed: true } : {}) }) });
      const result = await response.json(); if (!live()) return;
      if (response.status === 401 || response.status === 403) { setRow(null); onDenied(); return; }
      if (!response.ok) throw Error(result.error ?? "Test checkout is unconfirmed. Do not retry creation.");
      const receipt = op === "history" ? result.checkouts?.[result.checkouts.length - 1] : result;
      if (op === "history" && !receipt) { setMessage("No saved test checkout for this campaign."); return; }
      requestId.current = receipt.id; setRow(receipt);
      setMessage(receipt.state === "confirmed" ? "Test payment verified by server. TEST entitlement recorded only; no real paid access or subscription." :
        receipt.state === "open" ? "Test hosted checkout ready. Return here and choose Verify test payment; return URLs do not prove payment." :
        "Test creation is unconfirmed. Do not create another session. Reconcile the original request.");
    } catch (e) { if (live()) setMessage((e as Error).message); }
    finally { if (live()) setBusy(false); }
  }
  return <details className="mt-3 rounded border bg-white p-3 text-sm">
    <summary className="cursor-pointer font-semibold">Secure test checkout · not live billing</summary>
    <div className="mt-3 space-y-3">
      <p>Guided setup: {launchDollars(LAUNCH_OFFER.setup)} one time. Optional remote training: {launchDollars(LAUNCH_OFFER.training.remote)} for Making the Ask and What to Say When. TEST ONLY. No monthly charge, hosting, in-person travel, screening or PIR purchase. Nothing activates live paid access.</p>
      <p>This finite TEST flow covers guided setup only. Training is not selected or authorized.</p>
      <button className="rounded border px-3 py-2 disabled:opacity-40" disabled={busy || requestId.current !== null} onClick={()=>{
        requestId.current=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join("");
        setMessage("Local setup review reference prepared. No checkout request was sent. This exact reference requires separate server approval before dispatch.");
      }}>Prepare setup review reference</button>
      <button className="rounded border px-3 py-2 disabled:opacity-40" disabled={busy || row !== null || requestId.current === null} onClick={() => void run("create")}>Review / open secure TEST checkout</button>
      <button className="ml-2 rounded border px-3 py-2 disabled:opacity-40" disabled={busy} onClick={() => void run("history")}>Load latest saved test receipt</button>
      {row?.state === "open" && <div className="flex flex-wrap gap-3">
        <a href={row.url ?? undefined} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="underline">Open Stripe-hosted test card page</a>
        <button className="rounded border px-3 py-2" disabled={busy} onClick={() => void run("confirm")}>Verify test payment with server</button>
      </div>}
      {row && <button className="rounded border px-3 py-2" disabled={busy} onClick={() => void run("status")}>Reload this test receipt</button>}
      <p role="status">{message}</p>
      {requestId.current && <p className="break-all text-xs">Test request reference: {requestId.current}. This reference is not proof of payment or permission to charge.</p>}
      <p className="text-xs">Reload saved test history after returning or reopening the campaign. An uncertain creation is never automatically retried. Hosted checkout does not store card numbers in Launch.</p>
    </div>
  </details>;
}
