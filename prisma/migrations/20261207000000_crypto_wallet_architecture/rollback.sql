-- Rollback crypto/fiat architecture. Run only after confirming no enabled real-money operations.
DROP TABLE IF EXISTS "WalletAddressScreening";
DROP TABLE IF EXISTS "CryptoWithdrawal";
DROP TABLE IF EXISTS "CryptoDeposit";
DROP TABLE IF EXISTS "ConversionQuote";
DROP TABLE IF EXISTS "SupportedAsset";
ALTER TABLE "Wallet"
  DROP COLUMN IF EXISTS "pendingDepositBalance",
  DROP COLUMN IF EXISTS "reservedTokenBalance",
  DROP COLUMN IF EXISTS "availableTokenBalance",
  DROP COLUMN IF EXISTS "network",
  DROP COLUMN IF EXISTS "tokenSymbol",
  DROP COLUMN IF EXISTS "fiatCurrency";
ALTER TABLE "User" DROP COLUMN IF EXISTS "complianceStatus";
DROP TYPE IF EXISTS "ComplianceStatus";
DROP TYPE IF EXISTS "ConversionStatus";
DROP TYPE IF EXISTS "AssetKind";
