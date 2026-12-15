# Playline — sports & games demo

A mobile-first Next.js App Router prototype for a real-time sports and casino interface. This is a **non-monetary UI demo**: authentication, wagers, deposits, withdrawals, and payment processing are intentionally disabled. The displayed wallet and fixtures are mock data.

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

## Crypto Deposits (EVM)

The wallet modal supports Trust Wallet through Reown AppKit/WalletConnect. It signs a short-lived, single-use wallet login challenge, creates an authenticated server session, requests a unique invoice address derived from a server-configured extended public key, and sends an ERC-20 `transfer` directly from the user's wallet. It never requests approvals, seed phrases, or private keys. Supported pairs are Base USDC and Polygon USDC/USDT.

The browser sends a transaction hash only as a lookup hint. The server independently checks the configured RPC chain ID, transaction receipt and canonical block, successful status, token contract, invoice address, exact six-decimal amount, and confirmation threshold. Only after confirmation does one serializable database transaction write the crypto-denominated balance, unique ledger row, invoice status, and audit event. Replayed hashes/invoices cannot create another ledger credit. Unverified transfers to expired invoices are marked for manual review and are not credited.

Crypto balances are kept separate from the demo USD sportsbook balance. There is no token-to-USD conversion, sports wagering integration, crypto withdrawal/signing, treasury sweeping, custody provider, or automated recovery process for an incorrect/late transfer. This is not a complete real-money launch system; the production flags remain `false` by default.

### Configuration

For local development, copy `.env.example` to `.env.local` and set values there. `.env.local` is git-ignored. In production, set the same values through the hosting provider's server environment configuration. Never commit secrets or put server values in `NEXT_PUBLIC_` variables.

- `NEXT_PUBLIC_REOWN_PROJECT_ID`: paste the public Project ID from the Reown dashboard. Add local and production app domains to the project's allowed-domain list.
- `NEXT_PUBLIC_APP_URL`: the exact origin for this deployment, such as `http://localhost:3000` locally or the HTTPS production origin.
- `DATABASE_URL`: the PostgreSQL connection string for the environment. Use a managed database, TLS, restricted credentials, and backups.
- `BASE_RPC_URL` and `POLYGON_RPC_URL`: HTTPS JSON-RPC endpoint URLs from an RPC provider account, such as Alchemy or QuickNode. These are server-only; do not use `NEXT_PUBLIC_` prefixes.
- `BASE_USDC_CONTRACT`, `POLYGON_USDC_CONTRACT`, `POLYGON_USDT_CONTRACT`: verify the token contract addresses against the issuers' official supported-chain lists and chain explorers before configuring them. Do not copy addresses from untrusted sources.
- `BASE_REQUIRED_CONFIRMATIONS` and `POLYGON_REQUIRED_CONFIRMATIONS`: security thresholds selected after chain-risk review; there are intentionally no guessed production values.
- `EVM_DEPOSIT_XPUB`: a **public extended key only**, exported from a treasury/custody wallet at derivation path `m/44'/60'/0'/0`. It must be an xpub with depth 4. Keep it server-side in `.env.local`/hosting secrets configuration, not in browser variables. Never paste an xprv, private key, or seed phrase. The private key holder must be a separate, secured custody/sweeping system; this app does not contain one.
- `PAYMENTS_CRYPTO_DEPOSITS`: leave `false` until production database migrations, RPC/token configuration, treasury custody/sweep operations, security review, and end-to-end tests are complete. Do not enable it just to test the UI.

There is **no Trust Wallet API key**. The user connects and approves the transfer in Trust Wallet; Reown's Project ID enables WalletConnect. The xpub is not a Trust Wallet user key: it belongs to the platform's separately managed deposit-address derivation setup. Deposits to those addresses are custodial from the platform's perspective, even though the user controls their wallet.

### Database and Launch Gates

The forward migration is `prisma/migrations/20261214000000_add_wallet_crypto_payments/migration.sql`. Review it and apply it only to a known database backup/staging database first. The repository has an older migration that assumes pre-existing core tables and whose legacy `CryptoDeposit` columns do not match the current Prisma model. Establish the existing database's migration baseline and reconcile that legacy drift before using `prisma migrate deploy`; do not run `db:push` against production or mark migrations applied without verifying the actual schema.

The payment tests validate cryptographic address derivation and transaction-verification rules, but do not replace integration tests against PostgreSQL and test-chain RPCs. Rate limiting, KYC/AML, jurisdiction controls, transaction monitoring/reconciliation, treasury sweeps, withdrawal approval/signing, incident response, and an independent security audit are still required before real funds. A connected wallet is not proof of legal eligibility to gamble.

## Demo fairness note

The browser mini-game hashes a disclosed demo server seed with the client seed and round number. It demonstrates commitment/reveal mechanics only; a real service must generate and commit the server seed on a trusted backend, protect seeds, and publish independently verifiable test vectors. The game has no stake or payout.
