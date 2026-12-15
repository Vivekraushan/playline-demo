import assert from "node:assert/strict";
import test from "node:test";
import { bytesToHex } from "viem";
import { HDKey } from "@scure/bip32";
import { privateKeyToAccount } from "viem/accounts";
import { deriveEvmDepositAddress } from "@/lib/payments/derive-evm-address";

const testRoot = HDKey.fromMasterSeed(new Uint8Array(32).fill(7)).derive("m/44'/60'/0'/0");
const xpub = testRoot.publicExtendedKey;

test("derives invoice addresses from a public account key only", () => {
  const privateKey = testRoot.deriveChild(0).privateKey;
  assert.ok(privateKey);
  const expected = privateKeyToAccount(bytesToHex(privateKey)).address;
  assert.equal(deriveEvmDepositAddress(xpub, 0), expected);
  assert.notEqual(deriveEvmDepositAddress(xpub, 0), deriveEvmDepositAddress(xpub, 1));
});

test("rejects private keys and unsafe derivation paths", () => {
  assert.throws(() => deriveEvmDepositAddress(testRoot.privateExtendedKey, 0), /must not contain private/);
  assert.throws(() => deriveEvmDepositAddress(xpub, -1), /non-hardened/);
  assert.throws(() => deriveEvmDepositAddress(xpub, 0x80000000), /non-hardened/);
  assert.throws(() => deriveEvmDepositAddress("not-an-xpub", 0), /valid extended public key/);
});
