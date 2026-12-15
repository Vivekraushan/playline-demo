CREATE TYPE "EvmInvoiceStatus" AS ENUM ('PENDING', 'CONFIRMING', 'COMPLETED', 'EXPIRED', 'REVIEW_REQUIRED');

CREATE TABLE "EvmWalletAccount" (
  "id" TEXT NOT NULL,
  "address" VARCHAR(42) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EvmWalletAccount_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EvmWalletAccount_address_key" ON "EvmWalletAccount"("address");
CREATE INDEX "EvmWalletAccount_createdAt_idx" ON "EvmWalletAccount"("createdAt");

CREATE TABLE "EvmAuthChallenge" (
  "id" TEXT NOT NULL,
  "address" VARCHAR(42) NOT NULL,
  "nonce" VARCHAR(64) NOT NULL,
  "domain" VARCHAR(255) NOT NULL,
  "message" TEXT NOT NULL,
  "chainId" INTEGER NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EvmAuthChallenge_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EvmAuthChallenge_nonce_key" ON "EvmAuthChallenge"("nonce");
CREATE INDEX "EvmAuthChallenge_address_expiresAt_idx" ON "EvmAuthChallenge"("address", "expiresAt");
CREATE INDEX "EvmAuthChallenge_expiresAt_idx" ON "EvmAuthChallenge"("expiresAt");

CREATE TABLE "EvmWalletSession" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "tokenHash" CHAR(64) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EvmWalletSession_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EvmWalletSession_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "EvmWalletAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EvmWalletSession_tokenHash_key" ON "EvmWalletSession"("tokenHash");
CREATE INDEX "EvmWalletSession_accountId_expiresAt_idx" ON "EvmWalletSession"("accountId", "expiresAt");

CREATE TABLE "EvmAddressSequence" (
  "network" VARCHAR(16) NOT NULL,
  "nextIndex" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EvmAddressSequence_pkey" PRIMARY KEY ("network")
);
INSERT INTO "EvmAddressSequence" ("network", "nextIndex", "updatedAt") VALUES
  ('BASE', 0, CURRENT_TIMESTAMP),
  ('POLYGON', 0, CURRENT_TIMESTAMP);

CREATE TABLE "EvmDepositInvoice" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "reference" VARCHAR(40) NOT NULL,
  "idempotencyKey" CHAR(64) NOT NULL,
  "network" VARCHAR(16) NOT NULL,
  "asset" VARCHAR(4) NOT NULL,
  "chainId" INTEGER NOT NULL,
  "tokenContract" VARCHAR(42) NOT NULL,
  "recipientAddress" VARCHAR(42) NOT NULL,
  "derivationIndex" INTEGER NOT NULL,
  "expectedAmount" DECIMAL(36,6) NOT NULL,
  "receivedAmount" DECIMAL(36,6),
  "transactionHash" VARCHAR(66),
  "confirmations" INTEGER NOT NULL DEFAULT 0,
  "requiredConfirmations" INTEGER NOT NULL,
  "status" "EvmInvoiceStatus" NOT NULL DEFAULT 'PENDING',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "verifiedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EvmDepositInvoice_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EvmDepositInvoice_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "EvmWalletAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EvmDepositInvoice_reference_key" ON "EvmDepositInvoice"("reference");
CREATE UNIQUE INDEX "EvmDepositInvoice_idempotencyKey_key" ON "EvmDepositInvoice"("idempotencyKey");
CREATE UNIQUE INDEX "EvmDepositInvoice_network_derivationIndex_key" ON "EvmDepositInvoice"("network", "derivationIndex");
CREATE UNIQUE INDEX "EvmDepositInvoice_network_recipientAddress_key" ON "EvmDepositInvoice"("network", "recipientAddress");
CREATE UNIQUE INDEX "EvmDepositInvoice_network_transactionHash_key" ON "EvmDepositInvoice"("network", "transactionHash");
CREATE INDEX "EvmDepositInvoice_accountId_createdAt_idx" ON "EvmDepositInvoice"("accountId", "createdAt");
CREATE INDEX "EvmDepositInvoice_status_expiresAt_idx" ON "EvmDepositInvoice"("status", "expiresAt");

CREATE TABLE "EvmCryptoBalance" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "network" VARCHAR(16) NOT NULL,
  "asset" VARCHAR(4) NOT NULL,
  "amount" DECIMAL(36,6) NOT NULL DEFAULT 0,
  "version" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EvmCryptoBalance_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EvmCryptoBalance_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "EvmWalletAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EvmCryptoBalance_accountId_network_asset_key" ON "EvmCryptoBalance"("accountId", "network", "asset");
CREATE INDEX "EvmCryptoBalance_updatedAt_idx" ON "EvmCryptoBalance"("updatedAt");

CREATE TABLE "EvmCryptoLedgerEntry" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "invoiceId" TEXT NOT NULL,
  "network" VARCHAR(16) NOT NULL,
  "asset" VARCHAR(4) NOT NULL,
  "amount" DECIMAL(36,6) NOT NULL,
  "transactionHash" VARCHAR(66) NOT NULL,
  "idempotencyKey" VARCHAR(128) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EvmCryptoLedgerEntry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EvmCryptoLedgerEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "EvmWalletAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "EvmCryptoLedgerEntry_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "EvmDepositInvoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EvmCryptoLedgerEntry_invoiceId_key" ON "EvmCryptoLedgerEntry"("invoiceId");
CREATE UNIQUE INDEX "EvmCryptoLedgerEntry_transactionHash_key" ON "EvmCryptoLedgerEntry"("transactionHash");
CREATE UNIQUE INDEX "EvmCryptoLedgerEntry_idempotencyKey_key" ON "EvmCryptoLedgerEntry"("idempotencyKey");
CREATE INDEX "EvmCryptoLedgerEntry_accountId_createdAt_idx" ON "EvmCryptoLedgerEntry"("accountId", "createdAt");

CREATE TABLE "PaymentAuditEvent" (
  "id" TEXT NOT NULL,
  "accountId" TEXT,
  "action" VARCHAR(48) NOT NULL,
  "subject" VARCHAR(80),
  "details" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaymentAuditEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PaymentAuditEvent_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "EvmWalletAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "PaymentAuditEvent_accountId_createdAt_idx" ON "PaymentAuditEvent"("accountId", "createdAt");
CREATE INDEX "PaymentAuditEvent_action_createdAt_idx" ON "PaymentAuditEvent"("action", "createdAt");
