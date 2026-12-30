"use client";

import { useEffect, useId, useState } from "react";
import {
  DEFAULT_LAUNCH_SELECTION, LAUNCH_OFFER, LAUNCH_SELECTION_KEY, launchDollars,
  parseLaunchSelection, reviewLaunchSelection, serializeLaunchSelection, shouldShowLaunchSales,
  type LaunchEntryContext, type LaunchSelection,
} from "@/lib/campaign-platform/sales-catalog";

type Props = {
  entry: LaunchEntryContext;
  /** Reuse the host's existing preview/setup path. This is not a purchase callback. */
  onStartPreview: () => void;
  /** Open existing account controls, including access to saved campaigns. */
  onSignIn: () => void;
};

const primary = "min-h-11 rounded-md bg-[rgb(var(--navy))] px-4 py-2 text-sm font-medium text-white hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--brass))]";
const secondary = "min-h-11 rounded-md border border-[rgb(var(--line))] bg-white px-4 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--brass))]";

/** Source candidate only: no checkout API, external payment link, mail or entitlement writes. */
export function CampaignLaunchSales({ entry, onStartPreview, onSignIn }: Props) {
  // Unmount drafts when entering a campaign/account/invitation, not just visually hide them.
  if (!shouldShowLaunchSales(entry)) return null;
  return <LaunchSalesSelection onStartPreview={onStartPreview} onSignIn={onSignIn} />;
}

function LaunchSalesSelection({ onStartPreview, onSignIn }: Pick<Props, "onStartPreview" | "onSignIn">) {
  const id = useId();
  const [selection, setSelection] = useState<LaunchSelection>({ ...DEFAULT_LAUNCH_SELECTION });
  const [draftStatus, setDraftStatus] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const review = reviewLaunchSelection(selection);
  useEffect(() => {
    try {
      const saved = parseLaunchSelection(sessionStorage.getItem(LAUNCH_SELECTION_KEY));
      if (saved) { setSelection(saved); setDraftStatus("Draft selection restored for this browser tab. Nothing purchased."); }
    } catch { /* Storage is optional; selection remains usable in memory. */ }
  }, []);
  function update(next: LaunchSelection) { setSelection(next); setReviewing(false); setDraftStatus("Selection changed. Save again to keep this draft in this tab."); }
  function saveDraft() {
    try {
      sessionStorage.setItem(LAUNCH_SELECTION_KEY, serializeLaunchSelection(selection));
      setDraftStatus("Draft selection saved for this browser tab only. Nothing purchased or activated.");
    } catch { setDraftStatus("This browser could not save the draft. Your selection remains on this screen."); }
  }
  return <section aria-labelledby={`${id}-title`} className="mx-auto max-w-7xl space-y-6 px-4 py-6 text-[rgb(var(--ink))] sm:px-6">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgb(var(--line))] pb-4">
      <p className="text-sm font-medium text-[rgb(var(--navy))]">Catapult Launch · Preview</p>
      <button type="button" className={secondary} onClick={onSignIn}>Sign in / return to saved campaigns</button>
    </div>
    <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
      <div className="space-y-4">
        <h1 id={`${id}-title`} className="max-w-2xl font-display text-3xl leading-tight text-[rgb(var(--navy))] sm:text-4xl">Turn your campaign plan into your next clear ask.</h1>
        <p className="max-w-2xl text-base leading-relaxed">Bring your prospects, campaign story and fundraising progress into one workspace, with Catapult’s guidance alongside your team.</p>
        <ul className="space-y-3 text-sm leading-relaxed">
          <li><strong>Focus your next conversations.</strong> Review prospects, gift-chart coverage and team assignments in a shared dashboard.</li>
          <li><strong>Build a consistent campaign story.</strong> Prepare editable case summaries, FAQs, a Board Kit and a campaign website preview.</li>
          <li><strong>Keep decisions moving.</strong> Ask CAT for campaign guidance and return to your saved campaign when you sign in.</li>
        </ul>
        <button type="button" className={primary} onClick={onStartPreview}>Explore the preview</button>
        <p className="text-xs leading-relaxed text-[rgb(var(--ink))]/70">Use fictional/sample data in this preview. Exploring or signing up is not a purchase and does not activate paid services.</p>
      </div>
      <aside className="border-l-2 border-[rgb(var(--brass))] bg-white p-5">
        <h2 className="font-display text-xl text-[rgb(var(--navy))]">A guided start, then support for your campaign</h2>
        <dl className="mt-4 space-y-4 text-sm">
          <div><dt>Guided setup · one time</dt><dd className="font-display text-2xl">{launchDollars(LAUNCH_OFFER.setup)}</dd></div>
          <div><dt>Launch · monthly, without website hosting</dt><dd className="font-display text-2xl">{launchDollars(LAUNCH_OFFER.monthly.standard)}<span className="font-sans text-sm"> / month</span></dd></div>
        </dl>
        <p className="mt-4 text-sm leading-relaxed">Monthly support is for as long as the campaign continues. Select website hosting and training below to review your offer.</p>
      </aside>
    </div>

    <div className="grid items-start gap-6 lg:grid-cols-[1.35fr_1fr]">
      <div className="space-y-6">
        <fieldset className="space-y-3 border-t border-[rgb(var(--line))] pt-4">
          <legend className="px-1 font-display text-xl text-[rgb(var(--navy))]">1. Choose your monthly package</legend>
          {(["standard", "hosted"] as const).map(plan => <label key={plan} className="flex cursor-pointer items-start gap-3 bg-white p-4 text-sm">
            <input className="mt-1 h-4 w-4 accent-[rgb(var(--navy))]" type="radio" name={`${id}-plan`} value={plan} checked={selection.plan === plan} onChange={() => update({ ...selection, plan })} />
            <span><strong className="block">{plan === "standard" ? "Launch without website hosting" : "Launch with website hosting"} · {launchDollars(LAUNCH_OFFER.monthly[plan])} / month</strong>
              <span className="mt-1 block">{plan === "standard" ? "Prepare your campaign website preview; hosting is not included." : "Includes campaign website hosting in the monthly package. This preview does not publish a site."}</span></span>
          </label>)}
        </fieldset>
        <fieldset className="space-y-3 border-t border-[rgb(var(--line))] pt-4">
          <legend className="px-1 font-display text-xl text-[rgb(var(--navy))]">2. Add training, if you need it</legend>
          {([
            ["none", "No training selected", "You can review the core Launch offer without training."],
            ["remote", `${launchDollars(LAUNCH_OFFER.training.remote)} · two remote sessions`, "Making the Ask and What to Say When."],
            ["inPerson", `${launchDollars(LAUNCH_OFFER.training.inPerson)} · half day in person`, "Travel expenses are additional."],
          ] as const).map(([training, title, detail]) => <label key={training} className="flex cursor-pointer items-start gap-3 bg-white p-4 text-sm">
            <input className="mt-1 h-4 w-4 accent-[rgb(var(--navy))]" type="radio" name={`${id}-training`} value={training} checked={selection.training === training} onChange={() => update({ ...selection, training })} />
            <span><strong className="block">{title}</strong><span className="mt-1 block">{detail}</span></span>
          </label>)}
        </fieldset>
        <details className="border-t border-[rgb(var(--line))] pt-4 text-sm leading-relaxed">
          <summary className="min-h-11 cursor-pointer font-medium">Screening, research and survey services</summary>
          <div className="space-y-3 pt-2">
            <p>The offer includes an allowance of {LAUNCH_OFFER.screening.campaignAllowance.toLocaleString("en-US")} prospects for the full campaign, not each month. Additional prospects are {launchDollars(LAUNCH_OFFER.screening.additionalProspect)} each. Live screening remains off in this preview. No repeat screening or repeat-screening charges.</p>
            <p>Prospect Intelligence Reports (PIRs) are extra and not included in these totals. Current authoritative pricing must be confirmed separately. No credits are shared or transferred between Launch and Prospect Intelligence.</p>
            <p>Survey calling requires a separate quote. The approved quote recipient is {LAUNCH_OFFER.surveyQuoteRecipient}. This screen sends no request or email and places no service order.</p>
          </div>
        </details>
      </div>
      <section aria-labelledby={`${id}-review`} className="space-y-4 bg-white p-5">
        <h2 id={`${id}-review`} className="font-display text-xl text-[rgb(var(--navy))]">3. Review your selection</h2>
        <dl className="space-y-3 text-sm" aria-live="polite">
          <div className="flex justify-between gap-4"><dt>Guided setup · one time</dt><dd>{launchDollars(review.setup)}</dd></div>
          <div className="flex justify-between gap-4"><dt>Training · {selection.training === "none" ? "not selected" : selection.training === "remote" ? "two remote sessions" : "half day in person"}</dt><dd>{launchDollars(review.training)}</dd></div>
          <div className="flex justify-between gap-4 border-t border-[rgb(var(--line))] pt-3 font-semibold"><dt>One-time subtotal</dt><dd>{launchDollars(review.oneTimeSubtotal)}</dd></div>
          <div className="flex justify-between gap-4 font-semibold"><dt>Recurring monthly · {selection.plan === "hosted" ? "with hosting" : "without hosting"}</dt><dd className="shrink-0">{launchDollars(review.monthly)} / month</dd></div>
        </dl>
        <p className="text-xs leading-relaxed">Selection estimate, not an invoice or amount due today. {review.travelAdditional && "Travel expenses are additional and not included. "}PIRs, survey quotes and any additional screening are excluded. No minimum term or cancellation policy is established here; terms must be confirmed before payment.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondary} onClick={saveDraft}>Save draft selection</button>
          <button type="button" className={primary} onClick={() => setReviewing(true)}>Review checkout availability</button>
        </div>
        <p role="status" className="text-xs leading-relaxed">{draftStatus}</p>
        <div className="space-y-3 border-t border-[rgb(var(--line))] pt-4">
          <h3 className="font-semibold text-[rgb(var(--navy))]">Secure test checkout is not available yet</h3>
          <p id={`${id}-checkout`} className="text-sm leading-relaxed">Payment is disabled until an isolated, verified non-live payment environment and secure checkout are configured. No card information is collected, no charge is made and no paid access is granted.</p>
          {reviewing && <p role="status" className="text-sm font-medium">Selection reviewed only. Nothing has been ordered, paid or activated. You can still explore the preview or sign in.</p>}
          <button type="button" disabled aria-describedby={`${id}-checkout`} className={`${primary} cursor-not-allowed opacity-50`}>Continue to secure test checkout · unavailable</button>
        </div>
      </section>
    </div>
  </section>;
}
