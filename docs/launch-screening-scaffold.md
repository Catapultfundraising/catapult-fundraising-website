# Launch screening protocol scaffold (disabled, not a screening release)

`lib/campaign-platform/screening-transport.server.ts` is a server-only,
unwired adapter for the existing DonorSearch detailed API specification.
No Launch route/UI imports it. It reads no environment variables. No
credentials, allowances, paid searches or production activation are included.

Both `enabled` and an explicit API key are required even for a stored-profile
read. Submission additionally requires `allowPaidSubmission`. These options
are not customer permissions or payment entitlements: a future authenticated
service must enforce those before using the adapter.

## Documented contract, not a live provider test

The confidential vendor v2.1 specification documents required first/last/state,
20-character client IDs, detailed JSON results, stored profile retrieval,
and detailed records with names/addresses/quality information. A saved
response's **structure only** was inspected to confirm detailed sections are
nested within `individual`.

The legacy summary API does not return an identity sufficient to match a
person. Detailed underlying records can provide evidence for review, but a
returned result/quality score does not itself verify identity. This scaffold
returns an allowlisted summary tagged `identityReview:"required"` and never
applies a rating to a campaign.

EstimatedCapacity is documented as an estimate over a five-year giving
horizon. It is not willingness, a verified amount or necessarily the client's
campaign pledge period. No recommendation formula is chosen here.

## Integration work deliberately not represented as complete

Before any operational use:

1. Obtain explicit activation/provisioning and paid-screening authorization;
   confirm API entitlement, billing rules and included screening allowance.
2. Add a durable, campaign/principal/constituent-bound request manifest and
   input digest, unique non-PII20-character ID, CAS claim/lease and resumable
   progress. Do not reuse names or client donor IDs as global screening IDs.
3. Persist the claim **before** the potentially billable request. There must
   be no automatic retry of an ambiguous submission. A302 or timeout may
   already have created a profile; recover with an approved stored-profile
   read and manual review, never blind resend.
4. Build identity/evidence review and approved result application preserving
   source fields, manual edits, excluded records and tenant/role boundaries.
   The adapter's summary alone does not provide that user experience.
5. Verify real provider response/no-record/error shapes and retrieval costs
   in an explicitly authorized controlled check. This task made zero live
   DonorSearch calls.

Requests are restricted to the documented vendor host, use manual redirects,
no-store/no-referrer,45second cancellation and a2MB response bound.
Error enums never expose credential-bearing URLs, campaign inputs or vendor
body messages. The adapter contains no retries or logging.

## Fictional test command

Next bundles its server-only marker internally; use its actual server export:

```sh
NODE_PATH=$PWD/node_modules/next/dist/compiled \
NODE_OPTIONS=--conditions=react-server \
npx tsx --test lib/campaign-platform/screening-transport.test.ts
```

All HTTP transport is injected fictional Responses. Tests exercise default-off
behavior, separate paid gate, documented request shape, required human review,
no redirect/retry, safe error enums, input/response bounds and malformed data.
