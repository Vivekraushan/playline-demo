import assert from "node:assert/strict";
import test from "node:test";
import { verifyCryptoDeposit } from "@/lib/payments/verify-crypto-deposit";
import type { VerifiedCryptoTransaction } from "@/lib/payment-architecture";

const intent = {
  depositAddress: "0xAbC",
  asset: "USDC" as const,
  network: "ETHEREUM" as const,
  expectedAmount: "5",
  requiredConfirmations: 3,
};

const transaction: VerifiedCryptoTransaction = {
  transactionHash: "0xabc123",
  asset: "USDC",
  network: "ETHEREUM",
  toAddress: "0xabc",
  amount: "5.25",
  confirmations: 2,
  includedInCanonicalChain: true,
};

test("keeps unmatched deposits pending", () => {
  assert.deepEqual(verifyCryptoDeposit(intent, null), { status: "PENDING", confirmations: 0 });
});

test("waits for the configured confirmation threshold", () => {
  assert.equal(verifyCryptoDeposit(intent, transaction).status, "CONFIRMING");
  assert.equal(verifyCryptoDeposit(intent, { ...transaction, confirmations: 3 }).status, "COMPLETED");
});

test("matches Ethereum addresses without case sensitivity", () => {
  const result = verifyCryptoDeposit(intent, transaction);
  assert.equal(result.status, "CONFIRMING");
  assert.equal(result.receivedAmount, "5.25");
});

test("rejects underpayments, wrong destinations, wrong assets, and non-canonical transactions", () => {
  assert.throws(() => verifyCryptoDeposit(intent, { ...transaction, amount: "4.99" }));
  assert.throws(() => verifyCryptoDeposit(intent, { ...transaction, toAddress: "0xwrong" }));
  assert.throws(() => verifyCryptoDeposit(intent, { ...transaction, asset: "USDT" }));
  assert.throws(() => verifyCryptoDeposit(intent, { ...transaction, includedInCanonicalChain: false }));
});
