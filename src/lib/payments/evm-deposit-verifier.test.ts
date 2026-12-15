import assert from "node:assert/strict";
import test from "node:test";
import { verifyEvmDeposit, type EvmDepositIntent, type EvmDepositObservation } from "@/lib/payments/evm-deposit-verifier";

const intent: EvmDepositIntent = {
  network: "BASE",
  asset: "USDC",
  chainId: 8453,
  tokenContract: "0x1111111111111111111111111111111111111111",
  recipientAddress: "0x2222222222222222222222222222222222222222",
  expectedAmount: "12.500001",
  requiredConfirmations: 3,
};

const observation: EvmDepositObservation = {
  transactionHash: `0x${"a".repeat(64)}`,
  chainId: 8453,
  receiptStatus: "success",
  receiptBlockNumber: 100n,
  receiptTimestamp: 1_700_000_000n,
  receiptBlockHash: `0x${"b".repeat(64)}`,
  canonicalBlockHash: `0x${"b".repeat(64)}`,
  headBlockNumber: 101n,
  transfers: [{
    tokenContract: intent.tokenContract,
    recipientAddress: intent.recipientAddress,
    amount: 12_500_001n,
  }],
};

test("returns pending when the RPC has no receipt yet", () => {
  assert.deepEqual(verifyEvmDeposit(intent, null), { status: "PENDING", confirmations: 0 });
});

test("requires canonical confirmation depth before completion", () => {
  assert.equal(verifyEvmDeposit(intent, observation).status, "CONFIRMING");
  const confirmed = verifyEvmDeposit(intent, { ...observation, headBlockNumber: 102n });
  assert.equal(confirmed.status, "COMPLETED");
  assert.equal(confirmed.confirmations, 3);
});

test("rejects wrong chains, failed receipts, reorged blocks, and hash formats", () => {
  assert.throws(() => verifyEvmDeposit(intent, { ...observation, chainId: 137 }));
  assert.throws(() => verifyEvmDeposit(intent, { ...observation, receiptStatus: "reverted" }));
  assert.throws(() => verifyEvmDeposit(intent, { ...observation, canonicalBlockHash: `0x${"c".repeat(64)}` }));
  assert.throws(() => verifyEvmDeposit(intent, { ...observation, transactionHash: "not-a-hash" }));
});

test("requires the configured token, invoice recipient, and exact token amount", () => {
  assert.throws(() => verifyEvmDeposit(intent, {
    ...observation,
    transfers: [{ ...observation.transfers[0], tokenContract: "0x3333333333333333333333333333333333333333" }],
  }));
  assert.throws(() => verifyEvmDeposit(intent, {
    ...observation,
    transfers: [{ ...observation.transfers[0], recipientAddress: "0x4444444444444444444444444444444444444444" }],
  }));
  assert.throws(() => verifyEvmDeposit(intent, {
    ...observation,
    transfers: [{ ...observation.transfers[0], amount: 12_500_000n }],
  }));
  assert.throws(() => verifyEvmDeposit(intent, {
    ...observation,
    transfers: [...observation.transfers, observation.transfers[0]],
  }));
});

test("rejects invalid invoice configuration", () => {
  assert.throws(() => verifyEvmDeposit({ ...intent, expectedAmount: "0" }, observation));
  assert.throws(() => verifyEvmDeposit({ ...intent, expectedAmount: "1.0000001" }, observation));
  assert.throws(() => verifyEvmDeposit({ ...intent, requiredConfirmations: 0 }, observation));
  assert.throws(() => verifyEvmDeposit({ ...intent, tokenContract: "bad" }, observation));
});

test("rejects transfers included after the invoice expiration time", () => {
  assert.equal(verifyEvmDeposit({ ...intent, expiresAt: 1_699_999_999 }, observation).status, "EXPIRED");
});