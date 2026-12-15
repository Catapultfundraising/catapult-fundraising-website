# Launch CAT saved-record reads

Source-only addition. Runtime activation, real providers, publication and client-test acceptance are separate.

## Supported questions

- `How many records in NV?`
- `How many records in NV with capacity at least $100,000?`
- `List records assigned to "Alex Example" and stage Declined`
- `What is the total giving in FY 2025?`
- `List records who gave at least $500 in last calendar year`
- `What is the total cash in last 30 days?`

Fiscal annual totals come from the saved fiscal history, not lifetime giving or campaign cash. Calendar cash uses valid dated campaign cash rows only, never outstanding pledges. Relative periods use one captured server clock and Pacific calendar dates. A fiscal relative period needs an explicit fiscal-year boundary and label convention. Missing history is not zero. Missing cash dates are disclosed.

These are bounded, whole-question grammars, not unrestricted natural-language analytics. Unsupported factual refinements ask for a complete question rather than allowing the model to guess from a partial record list.

## Follow-ups

After a supported record answer, try `List them`, `How many`, `Only in CA`, or a supported amount comparison. CAT displays the complete carried filter. **Confirm filter** reads current saved records. Cancel clears the pending filter. A new unrelated question clears carry when answered.

Context and read-proposal tokens are separate HMAC purposes. They bind the exact validated plan, session cookie, tenant, campaign owner, campaign ID and HttpOnly browser nonce, and expire after ten minutes. They confer no write authority. Every request still authenticates and loads through existing campaign access. Edited tokens, other sessions/campaigns/browsers and expired proposals fail closed.

## Supporting-file questions

Ask explicitly about a saved supporting file. For multiple files, put the exact filename in quotation marks. Only saved UTF-8 `.txt` / `.md` bytes up to 64 KB are supported. PDF, scans, images, Office files and tables are not extracted by this change.

The answer is a selected exact passage, not a synthesized campaign case or a factual approval. No arbitrary URL is fetched. Campaign access, role, full attachment inventory digest and deadline are checked before dispatch, after the model and immediately before returning. Missing evidence never falls back to general advice.

## Request safeguards

The existing same-origin JSON and streamed 24 KB body limits remain. Token scalar sizes and whole chat-message history are validated. A bounded per-instance limiter admits at most two concurrent requests and 30 requests per minute for one authenticated account. This is defense in depth only, not a distributed spend or provider entitlement allowance.

No new secret is needed. Signing uses domain-separated HMAC with the existing server-side `PORTAL_WRITE_SECRET`; the raw key and session cookie are never included in a token or model prompt.

## Acceptance still needed

Run the normal signed-in Preview controls with a fictional campaign, including Confirm/Cancel, campaign switch, logout, concurrent edit, missing annual history, undated cash and unsupported document format. Confirm the exact current release's approved-library binding separately. No source unit test is evidence of actual provider, SQL, browser or live-library acceptance.
