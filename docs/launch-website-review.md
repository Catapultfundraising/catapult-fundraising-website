# Private website review source contract

This slice is private review history and an administrator-only **private publish rehearsal**, not hosted publishing. No public URL, slug, anonymous reader, hosting entitlement, DNS, provider, payment, deployment or publication operation is created. The Launch Website tab now has private lifecycle controls; other dashboards do not receive them.

## Existing owners retained

`websiteHtml` remains the only campaign-page renderer. Its three layouts (`standard`, `editorial`, `impact`), selected public photographs with nonempty alt text, external giving link, safe text rendering and permanent Catapult Launch attribution are unchanged. Cash plus outstanding uses the unchanged Launch ledger owner. Private supporting files and prospect records do not enter the rendered page.

## Private protocol

The new same-origin, no-store `/api/campaign-platform/website-review` POST facade requires a current authenticated campaign administrator. Staff, viewers and planning contacts cannot create, list or withdraw reviews.

* `preview {ref}` loads the **saved** campaign on the server, renders it, then revalidates admin access/current saved source. Returns private HTML/hash/bytes, a conservative saved-body digest and current services revision. The administrator UI displays a derivative in an empty-sandbox iframe, with no-referrer and restrictive CSP; it never injects HTML into the application DOM.
* `create {ref,sourceDigest,sha256,requestId,expectedRevision,confirmed:true}` renders the current saved campaign again. It accepts no browser HTML, renderer, bytes, URL or publication state. Both reviewed digests must match. A caller-generated 64-character lowercase hex request ID deduplicates a retry; changed-content reuse refuses.
* `list {ref}` returns private metadata, source-current flag and any withdrawal, never stored HTML or internal request IDs. It is not a public reader.
* `withdraw {ref,id,sha256,reason,expectedRevision}` appends an exact-artifact private withdrawal. It never deletes/edits the snapshot or claims to unpublish a hosted page. An identical retry is safe; changed historical reason refuses.

The existing protected Engage transport accepts the server-rendered command from the authenticated website service. The ordinary browser `/services` facade explicitly does **not** allow that command. Backend authority independently checks current administrator access, the actual saved-body digest and services revision; the existing transaction CAS then binds access, saved campaign body and sidecar state atomically. A role downgrade/source edit between snapshot and commit prevents the write.

## Persistence

Optional versioned `websiteReviews` history lives in the existing reserved `cp-services-*` sidecar, not campaign body/facts/CAT payloads or a new registry/table. Existing service/PIR/survey/email history is retained. Both website memory adapter and actual Engage receiver use the same model. Legacy sidecars without the optional field remain valid; malformed present history fails closed, never resets.

Each immutable snapshot retains the exact HTML, UTF-8 byte length, raw HTML SHA-256, renderer version, canonical saved-source digest, review identity/time and private idempotency identity. Withdrawal metadata is separate and append-only. Normal services lists omit website reviews entirely.

Technical storage safety ceilings are 2 MiB per rendered snapshot, 8 MiB total retained HTML, and 1,000 review identities. These are not purchased hosting allowances. Reaching a limit refuses; it never prunes history. Whole-body canonical source hashing is intentionally conservative: even unrelated saved donor/import/notes changes require a new review. Read-time access decoration is excluded.

## Not enabled or inferred

No operational hosting URL, public namespace or entitlement has been established. The already-decided hosted/nonhosted subscription terms are unchanged. No hosting eligibility follows from setup or sales selection. There is no live publish/withdraw transport, anonymous read path, propagation claim, active site status or automatic publication. A separately reviewed exact operational package, authority and URL/entitlement decisions remain prerequisites. This private withdrawal alone cannot remove previously downloaded files.


## Private lifecycle preview (source-only operational boundary)

Both approved address choices are represented: a preferred Catapult-managed campaign name (not a URL; no base hostname is invented) and a plain client-owned hostname. The administrator can save either or both as append-only private requests. Every request remains `verification: pending`; it is not a reservation, collision check, ownership proof or eligibility grant. Plain ASCII names/hostnames only in this bounded UI; no URL paths, credentials, ports, query, fragments, wildcards, IP addresses or local/testing suffixes. Internationalized domain support is not claimed.

Additional exact same-origin private operations:

* `requestAddress {ref,kind,value,requestId,expectedRevision}` persists one pending preference. `kind` is `catapult-managed` or `client-domain`. Changed-content request-ID replay refuses. No public hostname, availability or DNS is returned.
* `rehearse {ref,id,sha256,sourceDigest,addressRequestId,requestId,expectedRevision,confirmed:true}` requires a current, unwithdrawn exact saved review and an address request in this same campaign. It saves `visibility: private-only` metadata, never public HTML or a URL. Successful replay is checked against current source and withdrawal before dedupe, so it cannot revive a withdrawn review. Changed-content replay refuses.
* `list` additionally returns pending address metadata and private rehearsal metadata with current-source and withdrawal-derived closure. Private request IDs remain omitted. `publication` is always `{runtime: off,publicUrl: null,entitlement: pending,ownership: pending,collision: pending}`.

Optional `addresses` and `rehearsals` are validated within the existing `websiteReviews` history; legacy histories remain valid. Max1,000 of each is a technical safety ceiling, not a commercial limit. Both commands use the same authoritative current administrator/source/services/ACL CAS, including concurrent downgrade/source edit/withdrawal. No campaign-local transaction proves global address uniqueness. Existing snapshot/service/survey/PIR history is retained unchanged.

The UI uses fresh access checks before and after awaited responses plus account/campaign/role/scope/source tickets. Campaign/source changes clear private display state; delayed old responses cannot repopulate it. A lost mutation response retains the original request body/identity for explicit same-request retry, never a blind new submission. A changed source blocks that retry. After loading and reconciling history the administrator can explicitly discard only the local retry; this does not undo or delete any durable record.

## Preview resource isolation and public reader contract

The original server-rendered artifact and its exact SHA-256 stay unchanged. Only the displayed derivative receives an early CSP: default/script/connect/font/media/frame/object/base/form denied, inline styles and embedded data images allowed. Hyperlinks become inert spans; refresh/base metadata is removed. Both the lifecycle saved-page iframe and Launch's existing editor iframe use an empty sandbox and no-referrer. Externally hosted assets/fonts/links are intentionally blocked, so the safe preview is not promised pixel-identical to a future hosted page. Embedded approved client photographs remain visible. Downloaded HTML retains its existing original contents; downloads are not public hosting.

`publicWebsiteReadContract()` always returns404, no HTML and no-store/nosniff/no-referrer. It has no configurable activation path and is not installed as a public route. This demonstrates fail-closed source behavior, **not** operational publication/withdrawal propagation.

Before an operational release: choose the Catapult-managed namespace; establish authoritative global collision and client-domain ownership verification; establish trusted paid-hosting eligibility; separately review the anonymous reader and exact immutable publication pointer, withdrawal/cache propagation, admin execution UI and provisioning authority. No DNS, domain purchase, hosting, payment, mail, provider operation or public publication occurs in this slice.

Focused verification owners: `scripts/test-launch-website-lifecycle.cjs` (actual facade/Engage JSON/receiver/CAS), `scripts/test-launch-website-lifecycle-ui.cjs` (actual rendered controls/deferred races), and `scripts/qa-launch-website-lifecycle.cjs` (built local HTTPS normal controls, fictional memory data, CSP no-network/embedded-photo proof). These do not activate a hosted site.
