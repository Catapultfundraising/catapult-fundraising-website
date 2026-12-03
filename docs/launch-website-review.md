# Private website review source contract

This slice is a private review-history foundation, **not hosted publishing**. No public URL, slug, anonymous reader, hosting entitlement, DNS, provider, payment, deployment or publication operation is created. There is no new dashboard button in this source milestone.

## Existing owners retained

`websiteHtml` remains the only campaign-page renderer. Its three layouts (`standard`, `editorial`, `impact`), selected public photographs with nonempty alt text, external giving link, safe text rendering and permanent Catapult Launch attribution are unchanged. Cash plus outstanding uses the unchanged Launch ledger owner. Private supporting files and prospect records do not enter the rendered page.

## Private protocol

The new same-origin, no-store `/api/campaign-platform/website-review` POST facade requires a current authenticated campaign administrator. Staff, viewers and planning contacts cannot create, list or withdraw reviews.

* `preview {ref}` loads the **saved** campaign on the server, renders it, then revalidates admin access/current saved source. Returns private HTML/hash/bytes, a conservative saved-body digest and current services revision. A future UI must show this HTML in an empty-sandbox iframe, not inject it into the application DOM.
* `create {ref,sourceDigest,sha256,requestId,expectedRevision,confirmed:true}` renders the current saved campaign again. It accepts no browser HTML, renderer, bytes, URL or publication state. Both reviewed digests must match. A caller-generated 64-character lowercase hex request ID deduplicates a retry; changed-content reuse refuses.
* `list {ref}` returns private metadata, source-current flag and any withdrawal, never stored HTML or internal request IDs. It is not a public reader.
* `withdraw {ref,id,sha256,reason,expectedRevision}` appends an exact-artifact private withdrawal. It never deletes/edits the snapshot or claims to unpublish a hosted page. An identical retry is safe; changed historical reason refuses.

The existing protected Engage transport accepts the server-rendered command from the authenticated website service. The ordinary browser `/services` facade explicitly does **not** allow that command. Backend authority independently checks current administrator access, the actual saved-body digest and services revision; the existing transaction CAS then binds access, saved campaign body and sidecar state atomically. A role downgrade/source edit between snapshot and commit prevents the write.

## Persistence

Optional versioned `websiteReviews` history lives in the existing reserved `cp-services-*` sidecar, not campaign body/facts/CAT payloads or a new registry/table. Existing service/PIR/survey/email history is retained. Both website memory adapter and actual Engage receiver use the same model. Legacy sidecars without the optional field remain valid; malformed present history fails closed, never resets.

Each immutable snapshot retains the exact HTML, UTF-8 byte length, raw HTML SHA-256, renderer version, canonical saved-source digest, review identity/time and private idempotency identity. Withdrawal metadata is separate and append-only. Normal services lists omit website reviews entirely.

Technical storage safety ceilings are 2 MiB per rendered snapshot, 8 MiB total retained HTML, and 1,000 review identities. These are not purchased hosting allowances. Reaching a limit refuses; it never prunes history. Whole-body canonical source hashing is intentionally conservative: even unrelated saved donor/import/notes changes require a new review. Read-time access decoration is excluded.

## Not enabled or inferred

No operational hosting URL/package has been selected. No hosting eligibility follows from setup or sales selection. There is no live publish/withdraw transport, anonymous read path, propagation claim, active site status or automatic publication. A separately reviewed exact operational package, authority and URL/entitlement decisions remain prerequisites. This private withdrawal alone cannot remove previously downloaded files.
