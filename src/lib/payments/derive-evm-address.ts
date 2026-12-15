import { secp256k1 } from "@noble/curves/secp256k1";
import { HDKey } from "@scure/bip32";
import { bytesToHex, getAddress, keccak256 } from "viem";

export function deriveEvmDepositAddress(extendedPublicKey: string, index: number): `0x${string}` {
  if (!Number.isSafeInteger(index) || index < 0 || index >= 0x80000000) {
    throw new Error("Deposit derivation index must be a non-hardened BIP32 index");
  }

  let root: HDKey;
  try {
    root = HDKey.fromExtendedKey(extendedPublicKey);
  } catch {
    throw new Error("EVM_DEPOSIT_XPUB must be a valid extended public key");
  }
  if (root.privateKey !== null) throw new Error("EVM_DEPOSIT_XPUB must not contain private key material");
  if (root.depth !== 4) throw new Error("EVM_DEPOSIT_XPUB must be exported at m/44'/60'/0'/0");

  const childKey = root.deriveChild(index).publicKey;
  if (!childKey) throw new Error("Unable to derive invoice public key");
  const uncompressedKey = secp256k1.ProjectivePoint.fromHex(childKey).toRawBytes(false);
  const publicKeyHash = keccak256(bytesToHex(uncompressedKey.slice(1)));
  return getAddress(`0x${publicKeyHash.slice(-40)}`);
}
