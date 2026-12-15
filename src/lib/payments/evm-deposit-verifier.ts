import { isAddress, parseUnits } from "viem";

export type EvmPaymentNetwork = "BASE" | "POLYGON";
export type EvmPaymentAsset = "USDC" | "USDT";

export interface EvmDepositIntent {
  network: EvmPaymentNetwork;
  asset: EvmPaymentAsset;
  chainId: number;
  tokenContract: string;
  recipientAddress: string;
  expectedAmount: string;
  requiredConfirmations: number;
  expiresAt?: number;
}

export interface EvmDepositObservation {
  transactionHash: string;
  chainId: number;
  receiptStatus: "success" | "reverted";
  receiptBlockNumber: bigint;
  receiptTimestamp: bigint;
  receiptBlockHash: string;
  canonicalBlockHash: string | null;
  headBlockNumber: bigint;
  transfers: Array<{
    tokenContract: string;
    recipientAddress: string;
    amount: bigint;
  }>;
}

export type EvmDepositVerification =
  | { status: "PENDING"; confirmations: 0 }
  | { status: "EXPIRED"; transactionHash: string; receivedAmount: string; confirmations: number }
  | { status: "CONFIRMING" | "COMPLETED"; transactionHash: string; receivedAmount: string; confirmations: number };

export class EvmDepositVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EvmDepositVerificationError";
  }
}

function sameAddress(left: string, right: string): boolean {
  return isAddress(left) && isAddress(right) && left.toLowerCase() === right.toLowerCase();
}

export function verifyEvmDeposit(
  intent: EvmDepositIntent,
  observation: EvmDepositObservation | null,
): EvmDepositVerification {
  if (!Number.isSafeInteger(intent.chainId) || intent.chainId <= 0) {
    throw new EvmDepositVerificationError("Configured chain ID is invalid");
  }
  if (!isAddress(intent.tokenContract) || !isAddress(intent.recipientAddress)) {
    throw new EvmDepositVerificationError("Configured token or invoice recipient address is invalid");
  }
  if (!Number.isSafeInteger(intent.requiredConfirmations) || intent.requiredConfirmations < 1) {
    throw new EvmDepositVerificationError("Confirmation threshold must be a positive integer");
  }

  let expectedAmount: bigint;
  try {
    expectedAmount = parseUnits(intent.expectedAmount, 6);
  } catch {
    throw new EvmDepositVerificationError("Invoice amount must be a valid six-decimal token amount");
  }
  if (expectedAmount <= 0n) throw new EvmDepositVerificationError("Invoice amount must be positive");
  if (!observation) return { status: "PENDING", confirmations: 0 };

  if (observation.chainId !== intent.chainId) throw new EvmDepositVerificationError("Transaction was read from the wrong chain");
  if (!/^0x[0-9a-fA-F]{64}$/.test(observation.transactionHash)) throw new EvmDepositVerificationError("Transaction hash is invalid");
  if (observation.receiptStatus !== "success") throw new EvmDepositVerificationError("Transaction execution failed");
  if (!observation.receiptBlockHash || !observation.canonicalBlockHash ||
      observation.receiptBlockHash.toLowerCase() !== observation.canonicalBlockHash.toLowerCase()) {
    throw new EvmDepositVerificationError("Transaction is not in the canonical chain");
  }
  if (observation.headBlockNumber < observation.receiptBlockNumber) {
    throw new EvmDepositVerificationError("Blockchain head is behind the transaction block");
  }

  const receivedAmount = observation.transfers
    .filter((transfer) => sameAddress(transfer.tokenContract, intent.tokenContract) &&
      sameAddress(transfer.recipientAddress, intent.recipientAddress))
    .reduce((total, transfer) => total + transfer.amount, 0n);

  if (receivedAmount !== expectedAmount) {
    throw new EvmDepositVerificationError("Verified token transfer amount does not exactly match the invoice");
  }

  const confirmationsBigInt = observation.headBlockNumber - observation.receiptBlockNumber + 1n;
  const confirmations = Number(confirmationsBigInt);
  if (!Number.isSafeInteger(confirmations)) throw new EvmDepositVerificationError("Confirmation count exceeds safe limits");
  if (intent.expiresAt !== undefined && Number(observation.receiptTimestamp) > intent.expiresAt) {
    return { status: "EXPIRED", transactionHash: observation.transactionHash.toLowerCase(), receivedAmount: intent.expectedAmount, confirmations };
  }

  return {
    status: confirmations >= intent.requiredConfirmations ? "COMPLETED" : "CONFIRMING",
    transactionHash: observation.transactionHash.toLowerCase(),
    receivedAmount: intent.expectedAmount,
    confirmations,
  };
}