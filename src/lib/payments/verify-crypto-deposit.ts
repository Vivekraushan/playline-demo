import { parsePositiveDecimal } from "@/lib/conversion";
import type { CryptoAsset, CryptoNetwork, VerifiedCryptoTransaction } from "@/lib/payment-architecture";

export interface CryptoDepositVerificationIntent {
  depositAddress: string;
  asset: CryptoAsset;
  network: CryptoNetwork;
  expectedAmount?: string;
  requiredConfirmations: number;
}

export type CryptoDepositVerification =
  | { status: "PENDING"; confirmations: 0 }
  | {
      status: "CONFIRMING" | "COMPLETED";
      transactionHash: string;
      receivedAmount: string;
      confirmations: number;
    };

export class CryptoDepositVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CryptoDepositVerificationError";
  }
}

function addressesMatch(network: CryptoNetwork, expected: string, actual: string): boolean {
  if (network === "ETHEREUM") return expected.toLowerCase() === actual.toLowerCase();
  return expected === actual;
}

export function verifyCryptoDeposit(
  intent: CryptoDepositVerificationIntent,
  transaction: VerifiedCryptoTransaction | null,
): CryptoDepositVerification {
  if (!Number.isSafeInteger(intent.requiredConfirmations) || intent.requiredConfirmations < 1) {
    throw new CryptoDepositVerificationError("Confirmation threshold must be a positive integer");
  }
  if (intent.expectedAmount !== undefined && parsePositiveDecimal(intent.expectedAmount) <= 0n) {
    throw new CryptoDepositVerificationError("Expected amount must be positive");
  }
  if (!transaction) return { status: "PENDING", confirmations: 0 };

  if (transaction.asset !== intent.asset || transaction.network !== intent.network) {
    throw new CryptoDepositVerificationError("Transaction asset or network does not match the deposit");
  }
  if (!addressesMatch(intent.network, intent.depositAddress, transaction.toAddress)) {
    throw new CryptoDepositVerificationError("Transaction destination does not match the assigned deposit address");
  }
  if (!transaction.includedInCanonicalChain) {
    throw new CryptoDepositVerificationError("Transaction is not confirmed in the canonical chain");
  }
  if (!transaction.transactionHash || !Number.isSafeInteger(transaction.confirmations) || transaction.confirmations < 0) {
    throw new CryptoDepositVerificationError("Transaction reference or confirmation count is invalid");
  }

  const receivedAmount = parsePositiveDecimal(transaction.amount);
  if (receivedAmount <= 0n) {
    throw new CryptoDepositVerificationError("Received amount must be positive");
  }
  if (intent.expectedAmount !== undefined && receivedAmount < parsePositiveDecimal(intent.expectedAmount)) {
    throw new CryptoDepositVerificationError("Received amount is below the requested deposit amount");
  }

  return {
    status: transaction.confirmations >= intent.requiredConfirmations ? "COMPLETED" : "CONFIRMING",
    transactionHash: transaction.transactionHash,
    receivedAmount: transaction.amount,
    confirmations: transaction.confirmations,
  };
}
