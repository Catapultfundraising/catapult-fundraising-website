# Launch CAT: bounded dashboard parity increment

Review-only source candidate based on Launch407ea2f190c5f7fa1ff3a94e1d70b93fea1ff2b4 and authenticated main35c8b00390e60de49dad28af085d92495822861f (fetched 2026-12-02). This is not complete CAT parity or deployed acceptance.

## Included

- A later small standalone progress slice uses Launch's unchanged `ledgerTotals`
  for “What is our campaign progress?”, “How much cash have we received?” and
  “What is our outstanding pledge balance?” (plus exact documented aliases in
  `progress-answers.ts`). “How much have we raised?” explicitly explains total
  commitments as cash plus outstanding, never conflating them. It uses the
  complete saved campaign, not planning funding estimates, annual history,
  capacity or proposed asks. Empty saved ledgers return zero; no campaign asks
  the person to open one. Malformed/nonfinite money cannot become a total.
- Progress-like dated, filtered, compound, comparative or forecast questions
  clarify instead of dropping conditions or reaching AI with an invented
  narrowed result. Only the latest complete question selects these totals.
  Unsupported short carried/date refinements ask for a complete question;
  chat prose is not an authorization or query token. General advice retains
  the existing path. This is not a general typed current-record executor.

- Pure `namedPortfolioRequest` grammar and supported roster recognizers extracted from main's `lib/dashboard-cat/committee.ts`, with the named grammar unchanged. The structural plan type is local; no employee semantic executor is imported.
- The main pure Portfolio owner, importing only extracted pure assignment membership helpers. No employee record/SQL/overlay loader, client selector, sealed source inventory or document store is included. Array.from replaces the membership helper's equivalent iterator spread for Launch's unchanged default target.
- Launch's authorized saved `tenantToDonors` projection is the only source. Complete named primary-or-secondary queries and roster/workload queries bypass AI. Distinct stable records count once per solicitor, even when both fields match; all saved stages are included. Planning leadership is not assignment evidence. Labels are not a verified committee headcount; unknown/case-colliding names and unsupported qualifiers explicitly decline.
- Full counts, at most25 whole displayed rows/entries and bounded text. Incomplete displayed lists say so. Unfiltered chart/seating and cash/outstanding/committed ledger owners remain unchanged.
- Exact-key Launch JSON envelope,24,000 streamed bytes, maximum10 messages and2,000 characters per message. Malformed/oversized requests are rejected rather than silently filtered or truncated. The widget retains a contiguous suffix of whole messages and byte-packs it; an older long CAT response remains visible but is not resent. No selected-record or employee token is accepted.
- Access recheck after the awaited saved-campaign load, before deterministic return. Existing checks around model execution remain, with one final check after asynchronous knowledge withdrawal revalidation.

## Still unsupported / dependencies deliberately not imported

- The unchanged Launch Portfolio UI currently excludes Declined records (`components/demo-data-dashboard.tsx:494`), unlike main CAT’s all-stage assignment semantics used here. This increment does not change that UI or promise its overflow list is complete.
- General typed filtered/count/capacity queries and arbitrary qualifiers still have no Launch typed authoritative executor. The new portfolio path refuses unsupported portfolio/committee questions rather than delegating a partial portfolio to AI. Other existing broad questions still use bounded context, not a full-file typed query guarantee.
- Annual/relative-period giving needs a complete authorized annual history projection and trusted clock/calendar/coverage contract. Saved annual fields alone do not prove completeness; missing years cannot mean zero. Campaign commitments are not annual history.
- Signed carried-query follow-ups need Launch-specific session/campaign/source-bound tokens, frozen periods, amendment review and Confirm/Edit/Cancel. This increment does not add them, nor reconstruct portfolios from assistant prose. Legacy chart-level user-history behavior remains unchanged and is not signed follow-up parity.
- Private-document drafting needs Launch-specific admission, own-campaign source/version/coverage/integrity checks, post-await revalidation and complete-output validation. Supporting uploads and existing case/kit drafts do not supply that contract. No six-client documents, source bodies, production seals or manifests were imported.
- The prior generic three-passage pilot remains withdrawn. No corpus, manifest, publication, refresh schedule or provider transport activation is part of this change. Existing strong everyday-English/no-visible-citations rules and approved CAT icon remain.

## Proof

Run `node --test scripts/test-launch-cat-parity.cjs` for offline parser, Launch projection, strict wire, stream and actual HTTP route behavior. The harness explicitly refuses real fetch/SQL/provider calls. Targeted existing assistant tests use the same TypeScript require hook. Run unchanged `npx tsc --noEmit --incremental false`; no compiler target relaxation. No live app/provider/storage testing or complete suite/build is claimed.
