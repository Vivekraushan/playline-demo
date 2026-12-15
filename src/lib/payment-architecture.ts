export type FiatCurrency = "INR" | "USD";
export type CryptoAsset = "USDT" | "USDC";
export type CryptoNetwork = "TRON" | "ETHEREUM" | "SOLANA";
export type TransactionStatus =
  | "DISABLED"
  | "PENDING"
  | "CONFIRMING"
  | "COMPLETED"
  | "FAILED"
  | "REVERSED";

export interface ConversionQuoteRequest {
  sourceCurrency: FiatCurrency | CryptoAsset;
  destinationCurrency: FiatCurrency | CryptoAsset;
  sourceAmount: string;
  network?: CryptoNetwork;
}

export interface ConversionQuote {
  quoteId: string;
  sourceCurrency: FiatCurrency | CryptoAsset;
  destinationCurrency: FiatCurrency | CryptoAsset;
  sourceAmount: string;
  destinationAmount: string;
  exchangeRate: string;
  feeAmount: string;
  quotedAt: string;
  expiresAt: string;
  status: "QUOTED";
}

export interface FiatDepositProvider {
  createDeposit(input: {
    amount: string;
    currency: FiatCurrency;
    idempotencyKey: string;
  }): Promise<never>;
  processWebhook(input: unknown): Promise<never>;
}

export interface FiatWithdrawalProvider {
  createWithdrawal(input: {
    amount: string;
    currency: FiatCurrency;
    destinationReference: string;
    idempotencyKey: string;
  }): Promise<never>;
}

export interface CryptoConversionProvider {
  getQuote(request: ConversionQuoteRequest): Promise<ConversionQuote>;
  executeQuote(quoteId: string, idempotencyKey: string): Promise<never>;
}

export interface CryptoDepositAddress {
  address: string;
  asset: CryptoAsset;
  network: CryptoNetwork;
  memo?: string;
  expiresAt?: string;
}

export interface VerifiedCryptoTransaction {
  transactionHash: string;
  asset: CryptoAsset;
  network: CryptoNetwork;
  toAddress: string;
  amount: string;
  confirmations: number;
  includedInCanonicalChain: boolean;
}

export interface BlockchainWalletProvider {
  getDepositAddress(userId: string, asset: CryptoAsset, network: CryptoNetwork): Promise<CryptoDepositAddress>;
  submitWithdrawal(input: {
    address: string;
    amount: string;
    asset: CryptoAsset;
    network: CryptoNetwork;
    idempotencyKey: string;
  }): Promise<never>;
}

export interface BlockchainTransactionMonitor {
  verifyTransaction(input: {
    transactionHash: string;
    asset: CryptoAsset;
    network: CryptoNetwork;
  }): Promise<VerifiedCryptoTransaction | null>;
}

export const REAL_PAYMENT_ERROR =
  "Real fiat or crypto transactions are disabled until legal, provider, custody, KYC/AML and operational approvals are complete.";

export function disabledPaymentGuard(): never {
  throw new Error(REAL_PAYMENT_ERROR);
}
