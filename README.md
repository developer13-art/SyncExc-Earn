# SyncExc Earn

Digital Task Marketplace and Rewards Platform.

Operated by YoungDev Technologies.

## Overview

SyncExc Earn connects users with legitimate digital earning opportunities and provides businesses with a platform to run verified campaigns. The platform consists of a user application, an advertiser portal, and an administrative control center.

## Stack

- TypeScript (end to end)
- Backend: Express + Prisma
- Frontend: React + Vite + TailwindCSS
- Database: Neon PostgreSQL
- Payments and Payouts: Paystack
- Hosting: Render

## Monorepo Layout

## Local Setup

### 1. Prerequisites

- Node.js 20 or newer
- A Neon PostgreSQL database
- Paystack test credentials

### 2. Install

```bash
npm install


npm run build:shared
npm run db:generate
npm run db:migrate
npm run db:seed

npm run dev:api
npm run dev:web
<<<<<<< HEAD
```

## Offerwall.me Integration

See [Offerwall.me Integration Guide](apps/api/docs/offerwall-me.md) for credentials, API behavior, test procedure, migration, production deployment, and troubleshooting. The configured callback is `https://earn.syncexc.com/api/postback/offerwall-me`.
=======

## Offerwall.me Integration

### Public callback URL

Configure this exact URL for the Offerwall.me placement:

```text
https://<API_HOST>/api/postback/offerwall-me
```

For example, if the API is hosted at `api.syncexcearn.com`:

```text
https://api.syncexcearn.com/api/postback/offerwall-me
```

The endpoint accepts HTTP POST requests, requires no browser session, and is not the `/api/webhooks/providers/offerwall` route.

### Environment variables

Set these server-side values:

```bash
OFFERWALL_APP_ID=<Public API key shown in placement credentials>
OFFERWALL_SECRET=<Private placement secret shown in placement credentials>
```

The public key identifies the placement. The private secret must never be exposed in the web app or mobile code. `OFFERWALL_APP_ID` is used in the placement URL and `OFFERWALL_SECRET` is used for postback MD5 verification and signed hosted-wall URLs.

### Offerwall.me publisher dashboard

1. Open the placement credentials screen.
2. Set the placement postback URL to `https://<API_HOST>/api/postback/offerwall-me`.
3. Configure PTC, shortlink, task and offer postbacks with the same placement callback URL.
4. Set the placement virtual currency to NGN for the existing NGN ledger, and configure its exchange carefully. SyncExc Earn currently converts the provider's `reward` decimal value directly to integer kobo (for example, `125.50` reward becomes `12550` kobo) and therefore must not mix virtual-currency units in one placement.
5. Allow Offerwall.me server IPs `95.216.65.163` and `2a01:4f9:2b:1dc::2` at the reverse proxy or firewall.
6. Enable signed user IDs only after testing, and keep the private secret on the server.

### Callback behavior

- `status=1` is an approval and creates an approved conversion with the reward in the available ledger balance.
- `status=2` is a reversal and reverses the matching reward from available or pending, once only.
- `subId` must be the SyncExc Earn `TaskAttempt.trackingReference` generated when the task is opened.
- `transId` is the provider transaction id and is enforced unique for approval idempotency.
- Every callback is written to `ProviderCallback`, including invalid signatures and unknown transactions.
- Valid callbacks return HTTP 200 with body `ok`. Missing parameters and signature failures return HTTP 200 with the documented-style `ERROR:` response text so Offerwall.me reports and retries them appropriately.

### Migration and tests

```bash
npm run db:generate
npm run db:migrate
npm test --workspace @syncexc/api
npm run build --workspace @syncexc/api
```

Do not add Redis or workers; retries are handled by Offerwall.me and PostgreSQL idempotency.
>>>>>>> c91bc7c0a8a8ba2a0feae112af1d8b2968497a25
