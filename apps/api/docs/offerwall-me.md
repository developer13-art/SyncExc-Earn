# Offerwall.me Integration

This integration uses the publisher APIs documented at [Offerwall.me API](https://offerwall.me/documentation/api) and [Offerwall.me Postback](https://offerwall.me/documentation/postback). It does not expose a parallel wallet or task ledger.

## Production Configuration

Configure the placement with this exact callback URL:

```text
https://earn.syncexc.com/api/postback/offerwall-me
```

Set these values in the API deployment secret store, never in the React build or a committed environment file:

```dotenv
OFFERWALL_ME_API_KEY=
OFFERWALL_ME_SECRET_KEY=
OFFERWALL_ME_BEARER_TOKEN=
OFFERWALL_ME_POSTBACK_URL=https://earn.syncexc.com/api/postback/offerwall-me
OFFERWALL_ME_BASE_URL=https://offerwall.me
OFFERWALL_ME_ENABLED=false
OFFERWALL_ME_IDENTITY_TTL_SECONDS=3600
OFFERWALL_ME_DEFAULT_CURRENCY=NGN
OFFERWALL_ME_EXCHANGE_RATE=1300
```

`OFFERWALL_ME_EXCHANGE_RATE` records the configured publisher exchange for operations documentation and diagnostics; it is not applied a second time to rewards. The publisher API documents rewards as already converted to the configured site currency. `payout` is retained separately as USD. Validate the placement's actual currency and rounding with Offerwall.me before setting `OFFERWALL_ME_ENABLED=true`.

The API can start when these optional provider credentials are absent. The provider reports unavailable until all credentials are present, the environment switch is enabled, and an authorized provider manager enables it in the admin providers screen. The private key and bearer token are server-side only.

## Signed User Identity

Authenticated SyncExc Earn user IDs are sent as Offerwall.me `id` and signed as `subId` identities for hosted links. The HMAC input is UTF-8 bytes for `offerwall-user-v1\n{API_KEY}\n{USER_ID}\n{EXPIRY}` with no final newline. The private placement secret signs the message using HMAC-SHA256. `identityExpires` is a Unix timestamp, at most 24 hours ahead; the configured default is one hour.

Inventory and task submission use the immutable ID from the verified JWT, the account country stored in SyncExc Earn, the Express IP resolved through the configured trusted proxy, and the request user agent for survey requests. Browser-supplied user IDs, IPs, and countries are ignored. User profile country must be a valid ISO-2 code; it is not silently defaulted to Nigeria by these routes.

## Provider API

Authenticated routes are mounted under `/api/providers/offerwall-me`:

| SyncExc Earn route | Offerwall.me endpoint |
| --- | --- |
| `GET /offers` | `GET /offerapi.php` |
| `GET /surveys` | `GET /surveyapi.php` |
| `GET /ptc` | `GET /api.php` |
| `GET /shortlinks` | `GET /slapi.php` |
| `GET /tasks` | `GET /taskapi.php` |
| `POST /tasks/:taskId/submit` | `POST /tasksubmit.php` |
| `GET /availability` | Live checks against each enabled inventory API |
| `GET /launch` | Hosted wall (disabled; use individually approved offers) |

All inventory calls include the documented `api`, `token`, `id`, `ip`, `country`, `identityExpires`, and `identitySignature` fields. Survey requests also include the browser `user_agent` when available. Inventory calls have an 8-second timeout and retry one transient GET failure. Inventory validation and account-country/device filtering happen server-side.

Provider tracking destinations returned by Offerwall.me may contain access credentials. They are retained unchanged in encrypted server storage, while the frontend receives only a short-lived, authenticated, single-use launch path. The path redirects to the exact provider URL only when the campaign is currently `APPROVED`, active, and unsuspended; it is not suitable for sharing and expires after ten minutes. The hosted-wall route is disabled because it would bypass individual campaign eligibility checks.

Task proof submissions accept text or one JPG, PNG, or WEBP image up to 5 MB. Image content signatures are checked in addition to the declared MIME type. Offerwall.me may respond Approved or Pending. Submission acceptance does not credit a wallet; only a verified status-1 postback does.

## Financial Processing

Offerwall.me `reward` is interpreted as an amount in the placement currency, converted exactly from decimal text to integer kobo once. It is not multiplied by the exchange rate again. `payout` is stored as a six-decimal USD amount and never included in the user wallet.

A valid `status=1` callback creates a unique provider transaction and approved conversion, a `RewardRecord`, and a balanced ledger transaction: debit Provider Receivables, credit Available User Rewards. Duplicate provider transaction IDs cannot create another reward. Status 2 must match an existing transaction's user, reward amount, and currency. It changes the reward/conversion state and posts a compensating ledger entry; original entries remain intact. A reversal after withdrawal creates a separate recovery receivable rather than rewriting the withdrawal.

The provider signature is exactly `MD5(subId + transId + reward + secretKey)`. Callback status `1` means valid credit; status `2` means reversal. Successful or already-processed callbacks return HTTP 200 with plain-text `ok`. Rejected callbacks are audited and return HTTP 200 with an `ERROR:` body. Internal database failures return HTTP 503 so the provider can retry. Unknown users, unknown original reversal transactions, mismatched reversals, malformed amounts, and unsupported offer types never create credits.

Callback payloads omit the signature and end-user IP from stored audit JSON. Signature status, processing result, error reason, transaction ID, offer type, and callback timestamps are retained in the existing provider callback audit table. Provider transaction IDs have a database uniqueness constraint.

## Eligibility and Compliance

Offerwall.me campaigns are preserved in `OfferwallMeCampaign` and evaluated centrally before any ordinary marketplace response. Every synchronized provider item is classified as `APPROVED`, `REVIEW`, or `REJECTED` from structured and text metadata. Only `APPROVED` and unsuspended campaigns appear in user inventory or can create a launch.

Automatic rejection covers unavailable Nigerian targeting, gambling/wagering/lottery text, deposits or financial commitments, purchases/subscriptions, financial identity or trading requirements, unsafe destinations, invalid rewards/currencies, unsupported campaign IDs, and explicit provider denial of incentivized traffic. Missing country targeting, unknown incentivized permission, unclear requirements, sensitive identity requirements, ambiguous financial language, and rewards at or above `OFFERWALL_ME_HIGH_REWARD_REVIEW_KOBO` are held for review.

Manual approval cannot override gambling, prohibited destinations, deposits, purchases, financial commitments, non-Nigerian targeting, unknown incentive permission, or unconfirmed NGN placement currency. Provider-data changes automatically re-evaluate the stored campaign and clear stale manual decisions. Every automated or manual classification is retained in `OfferwallMeEligibilityReview` with actor, old status, new status, reason, and timestamp.

Before enabling live inventory, an authorized admin must record written evidence for both NGN placement currency and permitted incentivized traffic under Admin → Providers → Offerwall.me. The evidence is stored with the integration record and is not inferable from the API alone.

## Database and Deployment

Apply the Prisma migration and regenerate the Prisma client:

```bash
npm run db:deploy
npm run db:generate
npm run build:shared
npm run build:api
```

Ensure the chart of accounts includes account `1110` (`Offerwall Reward Recovery Receivables`). The migration creates it when absent; the seed also upserts it. Apply the eligibility migration `20261217010000_offerwall_me_eligibility` before enabling live marketplace inventory. No Redis or external worker is required.

Set the placement's site currency to NGN and verify the configured 1300 exchange and rounding of 1 in Offerwall.me with a controlled placement before enabling live users. Do not multiply the returned reward by 1300 again. User balances remain the existing SyncExc Earn wallet and PostgreSQL double-entry ledger.

For CDN/firewall deployments, allow Offerwall.me's documented callback IPs `95.216.65.163` and `2a01:4f9:2b:1dc::2`. Do not apply browser challenges to `/api/postback/offerwall-me`. The API deployment must accept POST form-encoded and JSON bodies at the final URL.

## Testing

Run automated provider boundary tests:

```bash
npm test --workspace @syncexc/api
```

They cover signed identity generation/tampering/expiry, MD5 callback verification, decimal money parsing, inventory response validation, transient GET retries, text and multipart task submissions, image content signatures, Nigerian/non-Nigerian classification, gambling/deposit/purchase rejection, unknown permission, missing country targeting, suspicious rewards, ambiguous requirements, and manual approval safeguards. Database-backed ledger rollback/idempotency tests still require a PostgreSQL test database; do not run financial callback tests against production data.

The publicly available Offerwall.me documentation specifies its dashboard test-postback feature only generally; it does not define a test marker, reserved transaction ID, or a no-credit callback contract. Do not infer a test flag or send an approval test using a real user's `subId`. For a callback smoke test, use a dedicated non-production placement and database and a `subId` that cannot identify a production account. Verify a successful signature and the HTTP 200 `ok` response. A signed callback for an unknown user is recorded as `unknown_user` and cannot credit anyone. Configure the dashboard test feature only according to the test values and instructions shown in the current publisher dashboard.

## Admin Operations

The existing Admin → Providers page displays availability, last successful inventory request, transaction and callback status counts, pending provider submissions, payout totals, and user reward liabilities. Provider transaction and callback-event searches require provider-manager/operations or finance roles as enforced by the API. Enablement requires both `OFFERWALL_ME_ENABLED=true` and an authorized admin action. Secrets are never returned by diagnostics.

## Troubleshooting

- `unavailable`: check all three credentials, both enable switches, database migration state, and outbound HTTPS connectivity.
- Empty inventory: confirm the module is enabled on the placement and the user's saved country/device is eligible; empty provider inventory remains empty in SyncExc Earn.
- `ERROR: Signature doesn't match`: verify the placement secret and exact provider parameter values. Regenerating the secret invalidates old signed identities and signatures.
- `ERROR: Original transaction not found`: Offerwall.me reversal arrived without a previously stored approval. It is audited and returns 503 for retry/reconciliation; investigate the provider transaction report.
- Approved submission but no wallet credit: task submission status is not a financial callback. Confirm Offerwall.me delivered a valid status-1 postback and inspect Admin → Providers callback events.
- Invalid proof image: resend a genuine JPG, PNG, or WEBP up to 5 MB; renaming another format is not accepted.
- Rotating the placement secret also makes encrypted short-lived launch links unreadable. Wait for their ten-minute expiry or let users refresh inventory.
