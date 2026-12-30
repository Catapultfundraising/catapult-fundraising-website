"use client";
import type { ReconciliationChoice, RefreshReview } from "@/lib/campaign-platform/refresh";
import { formatDollars as dollars } from "@/lib/gift-chart";

export function CampaignReconciliation({ review, onChoice }: {
  review: RefreshReview; onChoice: (id: number, choice: ReconciliationChoice) => void;
}) {
  return <div className="space-y-3">
    <p>File amounts describe a complete cash-received plus outstanding-pledge balance, not incremental payments. No payments are inferred. Choose for every difference before applying. Manual and unknown-origin money is never replaced.</p>
    {review.differences.map(d => <div key={d.cptid} className="rounded border p-3 space-y-2">
      <strong>{d.name} · ID {d.cptid}</strong>
      <p>Saved: cash {dollars(d.saved.received)}, outstanding {dollars(d.saved.outstanding)}. File: cash {dollars(d.incoming.received)}, outstanding {dollars(d.incoming.outstanding)}.</p>
      <p>Protected manual: cash {dollars(d.manual.received)}, outstanding {dollars(d.manual.outstanding)}. Protected unknown origin: cash {dollars(d.unknown.received)}, outstanding {dollars(d.unknown.outstanding)}.</p>
      <label className="block">Money reconciliation
        <select aria-label={`Reconcile ${d.name}`} value={d.choice ?? ""} onChange={e => onChoice(d.cptid, { action: e.target.value as ReconciliationChoice["action"], fingerprint: d.fingerprint })} className="mt-1 block w-full rounded border p-2">
          <option value="" disabled>Choose a reviewed action</option>
          <option value="keep">Keep saved balances</option>
          <option value="replace">Replace import-managed only; retain manual and unknown</option>
          <option value="manual">Manual reconcile: hold saved money, mark unresolved</option>
        </select>
      </label>
      {d.choice === "replace" && <p className="font-semibold text-amber-900">Confirm your file excludes protected money to avoid double counting. Result: cash {dollars(d.incoming.received + d.manual.received + d.unknown.received)}, outstanding {dollars(d.incoming.outstanding + d.manual.outstanding + d.unknown.outstanding)}. For manually added people, saved money stays unchanged.</p>}
      {d.choice === "manual" && <p className="font-semibold text-amber-900">HELD / UNRESOLVED. Saved money stays unchanged. Review the source ledger with your team, correct the imported balances, then upload again and choose an explicit action. This does not mark money reconciled.</p>}
    </div>)}
    {!!review.unresolved && <p role="status">{review.unresolved} money differences still need a decision.</p>}
  </div>;
}
