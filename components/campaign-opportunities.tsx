"use client";
import { useState } from "react";
import type { TenantRecord } from "@/lib/campaign-platform/tenant";
import { campaignOpportunity, reviewOpportunity } from "@/lib/campaign-platform/opportunities";
import { formatDollars } from "@/lib/gift-chart";

export function CampaignOpportunities({ campaign, readOnly, onChange }: {
  campaign: TenantRecord; readOnly: boolean; onChange: (t: TenantRecord) => void;
}) {
  const [error, setError] = useState("");
  const proposals = (campaign.constituents ?? []).flatMap(c => {
    const p = campaignOpportunity(campaign, c.cptid!); return p ? [p] : [];
  });
  return <details className="mx-auto max-w-7xl px-6 py-3">
    <summary className="cursor-pointer text-sm font-semibold">Gift opportunity review ({proposals.length} people)</summary>
    <div className="mt-3 space-y-3 rounded-lg border bg-white p-4">
      <p className="text-sm">CAT can suggest an additional ask using supplied DonorSearch capacity minus existing campaign commitments. Capacity is an estimate, not willingness or verified wealth; the screening horizon may differ from this campaign&apos;s term. Confirm the identity match, source horizon and evidence before accepting. Nothing changes gifts or payments. Only a current accepted proposal appears as an additional open ask.</p>
      <p className="text-sm">For a first gift, CAT proposes the supported capacity with no existing campaign commitment to subtract. Existing first-gift placements remain legacy/unreviewed until you review that person. Accept or change then controls the ask; reject removes it. Changed evidence pauses reviewed placement until another review. Original imported and manual values remain saved. Real screening is not activated; sample ratings cannot support suggestions.</p>
      {!proposals.length && <p className="text-sm">No people to review.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {proposals.map(p => <form key={`${p.c.cptid}:${p.fingerprint}:${p.decision?.reviewedAt ?? ""}`}
        className="space-y-2 border-t py-3" onSubmit={e => {
          e.preventDefault(); const fields = new FormData(e.currentTarget);
          try { onChange(reviewOpportunity(campaign, p.c.cptid!, p.fingerprint,
            String(fields.get("action")) as "accept" | "change" | "reject",
            Number(fields.get("amount")), String(fields.get("reason") ?? ""))); setError(""); }
          catch (err) { setError((err as Error).message); }
        }}>
        <h3 className="font-semibold">{p.c.name}</h3>
        <p className="text-sm">Cash {formatDollars(p.totals.received)} + outstanding {formatDollars(p.totals.outstanding)} = committed {formatDollars(p.totals.committed)}. Supplied capacity {formatDollars(p.c.ds?.capacity ?? 0)} ({p.c.ds?.source ?? "unrated"}, match {p.c.ds?.confidence ?? "unreviewed"}).</p>
        <p className="text-sm">{p.proposed ? `Proposed ${p.additional ? "additional" : "first-gift"} ask: ${formatDollars(p.proposed)}. Reason: supplied capacity less existing commitments.` : "No supported suggestion: insufficient capacity, sample/unreviewed match or solicitation exclusion."}</p>
        <p className="text-sm font-medium">{p.stale ? `Evidence changed. Previous decision is inactive; review again. Reviewed ${p.additional ? "additional-gift" : "first-gift"} placement is paused.` : p.decision ? `Reviewed: ${p.decision.action}, ${p.additional ? "additional " : ""}ask ${formatDollars(p.decision.amount)}. ${p.decision.reason}` : p.additional ? "Awaiting staff review. Not seated." : "Legacy/unreviewed placement retained until this person's first staff review."}</p>
        {!readOnly && <fieldset className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm">Review action<select name="action" className="block w-full rounded border p-2">{!!p.proposed && <><option value="accept">Accept suggested amount</option><option value="change">Change amount</option></>}<option value="reject">Reject proposal</option></select></label>
          <label className="text-sm">{p.additional ? "Additional ask" : "First-gift ask"} ($)<input name="amount" type="number" min="0" step="0.01" defaultValue={p.proposed} className="block w-full rounded border p-2" /></label>
          <label className="text-sm sm:col-span-2">Review reason (required for change or reject)<textarea name="reason" maxLength={2000} className="block w-full rounded border p-2" /></label>
          <label className="text-sm sm:col-span-2"><input required type="checkbox" /> I reviewed the identity match, source estimate and campaign commitment basis.</label>
          <button className="justify-self-start rounded bg-[#15212e] px-3 py-2 text-sm text-white">Save opportunity decision</button>
        </fieldset>}
      </form>)}
    </div>
  </details>;
}
