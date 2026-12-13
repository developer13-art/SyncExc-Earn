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
```

## Offerwall.me Integration

See [Offerwall.me Integration Guide](apps/api/docs/offerwall-me.md) for credentials, API behavior, test procedure, migration, production deployment, and troubleshooting. The configured callback is `https://earn.syncexc.com/api/postback/offerwall-me`.