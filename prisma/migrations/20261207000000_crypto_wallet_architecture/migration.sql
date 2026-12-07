-- Crypto/fiat wallet architecture migration.
-- This migration adds provider-neutral structures only.
-- No real-money feature is activated by this schema.

CREATE TYPE "AssetKind" AS ENUM ('FIAT', 'TOKEN');
CREATE TYPE "ConversionStatus" AS ENUM ('QUOTED', 'PROCESSING', 'COMPLETED', 'FAILED', 'EXPIRED', 'CANCELLED');
CREATE TYPE "ComplianceStatus" AS ENUM ('NOT_STARTED', 'PENDING', 'APPROVED', 'REJECTED', 'REVIEW_REQUIRED');

ALTER TABLE "User" ADD COLUMN "complianceStatus" "ComplianceStatus" NOT NULL DEFAULT 'NOT_STARTED';
ALTER TABLE "Wallet"
  ADD COLUMN "fiatCurrency" VARCHAR(3),
  ADD COLUMN "tokenSymbol" VARCHAR(24),
  ADD COLUMN "network" VARCHAR(64),
  ADD COLUMN "availableTokenBalance" DECIMAL(30,12) NOT NULL DEFAULT 0,
  ADD COLUMN "reservedTokenBalance" DECIMAL(30,12) NOT NULL DEFAULT 0,
  ADD COLUMN "pendingDepositBalance" DECIMAL(30,12) NOT NULL DEFAULT 0;

CREATE TABLE "SupportedAsset" (
  "id" TEXT NOT NULL,
  "symbol" VARCHAR(24) NOT NULL,
  "network" TEXT NOT NULL,
  "kind" "AssetKind" NOT NULL,
  "decimals" INTEGER NOT NULL DEFAULT 6,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "depositEnabled" BOOLEAN NOT NULL DEFAULT false,
  "withdrawalEnabled" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SupportedAsset_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SupportedAsset_symbol_key" UNIQUE ("symbol")
);
CREATE UNIQUE INDEX "SupportedAsset_symbol_network_key" ON "SupportedAsset"("symbol", "network");
CREATE INDEX "SupportedAsset_enabled_kind_idx" ON "SupportedAsset"("enabled", "kind");

CREATE TABLE "ConversionQuote" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "sourceCurrency" VARCHAR(24) NOT NULL,
  "destinationCurrency" VARCHAR(24) NOT NULL,
  "sourceAmount" DECIMAL(30,12) NOT NULL,
  "destinationAmount" DECIMAL(30,12) NOT NULL,
  "exchangeRate" DECIMAL(30,12) NOT NULL,
  "feeAmount" DECIMAL(30,12) NOT NULL,
  "provider" VARCHAR(80) NOT NULL,
  "providerReference" TEXT,
  "idempotencyKey" TEXT NOT NULL,
  "status" "ConversionStatus" NOT NULL DEFAULT 'QUOTED',
  "quotedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "completedAt" TIMESTAMP(3),
  "metadata" JSONB,
  CONSTRAINT "ConversionQuote_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ConversionQuote_providerReference_key" UNIQUE ("providerReference"),
  CONSTRAINT "ConversionQuote_idempotencyKey_key" UNIQUE ("idempotencyKey"),
  CONSTRAINT "ConversionQuote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "ConversionQuote_userId_quotedAt_idx" ON "ConversionQuote"("userId", "quotedAt");
CREATE INDEX "ConversionQuote_status_expiresAt_idx" ON "ConversionQuote"("status", "expiresAt");

CREATE TABLE "CryptoDeposit" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "fiatAmount" DECIMAL(20,6) NOT NULL,
  "fiatCurrency" VARCHAR(3) NOT NULL,
  "tokenAmount" DECIMAL(30,12) NOT NULL,
  "tokenSymbol" VARCHAR(24) NOT NULL,
  "network" VARCHAR(64) NOT NULL,
  "exchangeRate" DECIMAL(30,12) NOT NULL,
  "feeAmount" DECIMAL(30,12) NOT NULL,
  "provider" VARCHAR(80) NOT NULL,
  "providerReference" TEXT,
  "transactionHash" TEXT,
  "idempotencyKey" TEXT NOT NULL,
  "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
  "confirmations" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "CryptoDeposit_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CryptoDeposit_providerReference_key" UNIQUE ("providerReference"),
  CONSTRAINT "CryptoDeposit_transactionHash_key" UNIQUE ("transactionHash"),
  CONSTRAINT "CryptoDeposit_idempotencyKey_key" UNIQUE ("idempotencyKey"),
  CONSTRAINT "CryptoDeposit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "CryptoDeposit_userId_createdAt_idx" ON "CryptoDeposit"("userId", "createdAt");
CREATE INDEX "CryptoDeposit_status_createdAt_idx" ON "CryptoDeposit"("status", "createdAt");
CREATE INDEX "CryptoDeposit_tokenSymbol_network_idx" ON "CryptoDeposit"("tokenSymbol", "network");

CREATE TABLE "CryptoWithdrawal" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenAmount" DECIMAL(30,12) NOT NULL,
  "tokenSymbol" VARCHAR(24) NOT NULL,
  "network" VARCHAR(64) NOT NULL,
  "fiatAmount" DECIMAL(20,6) NOT NULL,
  "fiatCurrency" VARCHAR(3) NOT NULL,
  "exchangeRate" DECIMAL(30,12) NOT NULL,
  "feeAmount" DECIMAL(30,12) NOT NULL,
  "destinationRef" TEXT NOT NULL,
  "provider" VARCHAR(80) NOT NULL,
  "providerReference" TEXT,
  "transactionHash" TEXT,
  "idempotencyKey" TEXT NOT NULL,
  "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "CryptoWithdrawal_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CryptoWithdrawal_providerReference_key" UNIQUE ("providerReference"),
  CONSTRAINT "CryptoWithdrawal_transactionHash_key" UNIQUE ("transactionHash"),
  CONSTRAINT "CryptoWithdrawal_idempotencyKey_key" UNIQUE ("idempotencyKey"),
  CONSTRAINT "CryptoWithdrawal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "CryptoWithdrawal_userId_createdAt_idx" ON "CryptoWithdrawal"("userId", "createdAt");
CREATE INDEX "CryptoWithdrawal_status_createdAt_idx" ON "CryptoWithdrawal"("status", "createdAt");
CREATE INDEX "CryptoWithdrawal_tokenSymbol_network_idx" ON "CryptoWithdrawal"("tokenSymbol", "network");

CREATE TABLE "WalletAddressScreening" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "address" TEXT NOT NULL,
  "network" TEXT NOT NULL,
  "riskScore" INTEGER NOT NULL,
  "status" "ComplianceStatus" NOT NULL DEFAULT 'PENDING',
  "provider" TEXT NOT NULL,
  "providerReference" TEXT,
  "screenedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WalletAddressScreening_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WalletAddressScreening_address_network_key" UNIQUE ("address", "network"),
  CONSTRAINT "WalletAddressScreening_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "WalletAddressScreening_userId_screenedAt_idx" ON "WalletAddressScreening"("userId", "screenedAt");
CREATE INDEX "WalletAddressScreening_status_riskScore_idx" ON "WalletAddressScreening"("status", "riskScore");
