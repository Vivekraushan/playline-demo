# Playline — sports & games demo

A mobile-first Next.js App Router prototype for a real-time sports and casino interface. This is a **non-monetary UI demo**: authentication, wagers, deposits, withdrawals, crypto conversion, and payment processing are intentionally disabled. The displayed wallet and fixtures are mock data.

## Stack

- Next.js App Router, React, TypeScript, Tailwind CSS 4
- Zustand for local bet-slip state
- TanStack Virtual for the fixture feed
- Socket.IO for optional simulated odds updates
- Prisma + PostgreSQL schema for future persistence

## Start

1. Install Node.js 20.9 or later.
2. Install dependencies with `npm install`.
3. Run the web app with `npm run dev`, then open `http://localhost:3000`.
4. Optional live-update server: in a second terminal run `npm run odds:dev`. Copy `.env.example` to `.env.local` to connect the browser to the Socket.IO server. Without it, the page uses a local simulated odds stream.

Prisma client generation: `npm run db:generate`. For local schema iteration, set `DATABASE_URL` in `.env` and use `npm run db:push`. Use reviewed migrations, backups, TLS, and a managed PostgreSQL deployment for production.

## Project map

```text
prisma/schema.prisma               Wallet ledger, payments, bets, house config
server/odds-server.ts              Standalone demo Socket.IO odds publisher
src/app/                           Next.js routes and global styles
src/components/app-shell.tsx       Responsive shell, navigation, hero
src/components/virtual-match-list.tsx  Virtualized fixture list and odds buttons
src/components/bet-slip.tsx        Local single/acca/system slip and payout preview
src/components/casino-section.tsx  Searchable casino catalog and lazy game loader
src/components/crash-game.tsx      Canvas animation and SHA-256 fairness demo
src/store/bet-slip.ts              Zustand store and odds formatting
```

## Financial safety notes

The Prisma schema uses decimal amounts, immutable ledger entries, unique idempotency keys, payment-webhook deduplication, and restrictive relations. Any future money movement must be implemented server-side in a serializable database transaction with authorization, row-level concurrency control, provider webhook signature verification, audit trails, reconciliation, and jurisdiction-specific legal/compliance review. Never trust a browser balance or browser-generated game outcome. This repository does not include payment credentials, payment provider adapters, live betting settlement, or a production admin authorization system.

## Crypto/fiat architecture status

The repository now contains provider-neutral Prisma structures and TypeScript interfaces for:

- INR/USD to crypto and crypto to INR/USD conversion
- fiat deposit and payout providers
- blockchain wallet and transaction-monitoring providers
- conversion quotes with timestamps and idempotency keys
- crypto deposits and withdrawals
- available, reserved, and pending token balances
- wallet-address compliance screening

This is an implementation scaffold, not a live crypto wallet. Real transactions, private-key custody, provider credentials, KYC/AML verification, webhooks, and jurisdiction controls must remain disabled until independently approved. Every real-payment feature flag defaults to `false`.

The migration and rollback SQL are in `prisma/migrations/20261207000000_crypto_wallet_architecture/`.

## Demo fairness note

The browser mini-game hashes a disclosed demo server seed with the client seed and round number. It demonstrates commitment/reveal mechanics only; a real service must generate and commit the server seed on a trusted backend, protect seeds, and publish independently verifiable test vectors. The game has no stake or payout.
