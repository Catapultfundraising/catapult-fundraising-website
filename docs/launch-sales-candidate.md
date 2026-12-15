# Launch first-visit sales candidate

Source-only, preview-only. Baseline: `407ea2f190c5f7fa1ff3a94e1d70b93fea1ff2b4`.
No existing route, root, auth, campaign, payment, provider or configuration owner is changed.

## Minimal suggested integration (sole owner only)

Owner: `components/campaign-platform-preview.tsx`, inside its existing Launch shell,
after the header and invitation/recovery notices, before the existing settings/setup
content. Retain approved Launch image, private-safe footer, CAT scope lifecycle and all
existing controls. Avoid adding a second marketing shell, global providers or trackers.

1. Introduce host-owned entry state with explicit auth/session **and local recovery
   hydration settled** status. Do not derive readiness from `who === null`: it is null
   before the initial async session read. Errors must keep normal account/recovery
   controls accessible, not infer a new visitor or purchase eligibility.
2. Show `CampaignLaunchSales` only after session/invitation intake has settled and the
   user is signed out, has no genuine saved campaign/setup recovery, has no invitation,
   and has not chosen Explore/sign-in in this entry session. `shouldShowLaunchSales`
   is the pure guard; keep the existing flow as the alternate branch.
3. `hasSavedCampaign` means a genuine persisted campaign/setup that can be resumed,
   including intentional anonymous browser work. It must **not** mean the automatic
   `Sample Community Foundation` name, default goal, fictional donor/demo fallback or
   mere presence of a default tenant object. Do not classify by organization name:
   track whether recovery actually loaded persisted work. Resolve this before sales.
4. `onStartPreview`: set host `previewStarted` true, reveal existing guided setup/import
   controls and focus their heading. Do not create a campaign, clear recovery or invoke
   an account/provider/payment operation just to dismiss sales.
5. `onSignIn`: dismiss sales for this entry session, reveal existing account controls
   and focus `campaign-account-email`. Preserve existing Sign in/Create account and
   saved-campaign list/reload/reselect flow; do not use a new auth endpoint.
6. Signed-in users always bypass sales, including users with no campaigns and users
   choosing New campaign. Do not force existing accounts through sales after login.
   Invitations and recovery must remain actionable and never be covered by this view.
7. Keep existing auth/campaign scope fences intact. Render sales conditionally, not as
   an overlay or CSS-hidden subtree, so entering an account unmounts its local state.
   Do not replace or hide status/errors or the mounted campaign access controls.
8. Retain a way back to preview/sign-in even while checkout remains unavailable.
   Before mounting, reconcile the shell's screen-reader h1 with this view's visible h1.

Example only (not a replacement for host hydration/scope logic):

```tsx
const entry = {
  auth: !entryHydrated ? "loading" : who ? "signedIn" : "signedOut",
  hasSavedCampaign: recoveredPersistedWork,
  hasInvitation: !!inviteToken,
  previewStarted: entryDismissed,
} as const;
// Existing header/notices remain outside this conditional.
// Only replace the initial settings/setup area while sales is actually shown.
{shouldShowLaunchSales(entry)
  ? <CampaignLaunchSales entry={entry}
      onStartPreview={revealExistingPreview}
      onSignIn={revealExistingAccountControls} />
  : existingSettingsAndCampaignFlow}
```

## Commercial and safety boundary

`sales-catalog.ts` is an explicit reviewed commercial snapshot, not a payment price API.
Setup $4,999; monthly $1,299 without hosting/$1,499 with; remote $1,299 for **two**
sessions (Making the Ask; What to Say When); in person $3,000 half day plus travel.
No participant, staff, record or revision limit is invented.
Hosting is a bundle option, not a separately sold $200 item.
PIRs are extra/unpriced pending current authoritative prices, with no shared credits.
Survey recipient is displayed as plain text; no quote is sent. No repeat screening.
Screening allowance is 2,000 over the full campaign, then $0.40 per additional prospect;
runtime remains off. Selecting this offer does not grant an allowance or entitlement.

Drafts are opt-in browser-tab `sessionStorage`, exact version/plan/training IDs only.
No email, campaign ID, donor, card, price, order, payment status, or entitlement is saved.
No cross-account order intent or fulfillment is inferred from this anonymous draft.
Unknown/stale/oversized drafts fail closed; denied storage leaves in-memory UI usable.

The checkout button is actually disabled, with an adjacent always-visible explanation.
The review action only acknowledges the selection locally. There is no payment endpoint,
external payment link, card field, success page, subscription or mail call.
Do **not** turn the disabled button on by adding a prop or reusing live PI links.
Future checkout needs verified isolated non-live Stripe runtime/operator, server-owned
prices/account binding, exact session/webhook reconciliation, independent idempotent
Launch entitlements and approved lifecycle/terms. No cancellation/minimum term is promised.

## Design

Content order: benefit-led introduction and preview action → package/training
selection → separate one-time/monthly review → honest disabled checkout.
Anchors: actual Launch shell (approved identity and compact account controls),
actual `DemoDataDashboard` (Fraunces section headings, Manrope text, navy/brass/line
tokens and white working surfaces), and existing guided setup (numbered choices).
Direction: familiar consultative product entry, not a new marketing site.
Uses existing `app/globals.css` RGB tokens and font-display class; no new palette,
font, imagery, global stylesheet or shared dashboard token change. Responsive
two-column introduction/selection and review collapse to a single column; native
fieldset/radio labels, keyboard controls, live review/status and 44px buttons.
No invented social proof or publication claim.

## Targeted verification

```sh
npm install --prefix /workspace/launch-sales-test-tools jsdom@26
NODE_PATH=/workspace/launch-sales-test-tools/node_modules node scripts/test-launch-sales.cjs
npx tsc --noEmit --pretty false
```

DOM tests mount the actual React component, click native radio/actions and verify
the review, persistence, disabled checkout, entry bypass and zero fetch calls.
Transient DOM dependencies are outside the repository; no package/lockfile changes.
This is not deployed browser, integrated signup, visual screenshot or payment proof.
No full build/broad test loop is needed for this isolated candidate.
