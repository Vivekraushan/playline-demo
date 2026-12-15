import "server-only";

import { base, polygon } from "viem/chains";
import { createPublicClient, http, isAddress, type Hash, type Log } from "viem";
import {
  verifyEvmDeposit,
  type EvmDepositIntent,
  type EvmDepositObservation,
  type EvmPaymentAsset,
  type EvmPaymentNetwork,
} from "@/lib/payments/evm-deposit-verifier";

const transferTopic = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

type PaymentEnvironment = Record<string, string | undefined>;

export function getEvmDepositIntent(
  input: { network: EvmPaymentNetwork; asset: EvmPaymentAsset; recipientAddress: string; expectedAmount: string; expiresAt?: number },
  env: PaymentEnvironment = process.env,
): EvmDepositIntent {
  const networkConfig = input.network === "BASE"
    ? { chainId: 8453, confirmationKey: "BASE_REQUIRED_CONFIRMATIONS" }
    : { chainId: 137, confirmationKey: "POLYGON_REQUIRED_CONFIRMATIONS" };

  if (input.network === "BASE" && input.asset !== "USDC") {
    throw new Error("Only USDC is enabled on Base");
  }

  const contractKey = input.network === "BASE"
    ? "BASE_USDC_CONTRACT"
    : input.asset === "USDC" ? "POLYGON_USDC_CONTRACT" : "POLYGON_USDT_CONTRACT";
  const tokenContract = env[contractKey];
  const requiredConfirmations = Number(env[networkConfig.confirmationKey]);

  if (!tokenContract || !isAddress(tokenContract)) throw new Error(`${contractKey} must be a valid EVM address`);
  if (!Number.isSafeInteger(requiredConfirmations) || requiredConfirmations < 1) {
    throw new Error(`${networkConfig.confirmationKey} must be set to a positive integer`);
  }
  if (!isAddress(input.recipientAddress)) throw new Error("Invoice recipient must be a valid EVM address");

  return {
    network: input.network,
    asset: input.asset,
    chainId: networkConfig.chainId,
    tokenContract,
    recipientAddress: input.recipientAddress,
    expectedAmount: input.expectedAmount,
    requiredConfirmations,
    ...(input.expiresAt === undefined ? {} : { expiresAt: input.expiresAt }),
  };
}

function rpcUrl(network: EvmPaymentNetwork, env: PaymentEnvironment): string {
  const key = network === "BASE" ? "BASE_RPC_URL" : "POLYGON_RPC_URL";
  const value = env[key];
  if (!value) throw new Error(`${key} is required for server-side transaction verification`);
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${key} must be a valid HTTPS RPC URL`);
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) {
    throw new Error(`${key} must use HTTPS outside local development`);
  }
  return url.toString();
}

function decodeTransfers(logs: Log[], tokenContract: string): EvmDepositObservation["transfers"] {
  return logs.flatMap((log) => {
    const recipientTopic = log.topics[2];
    if (log.address.toLowerCase() !== tokenContract.toLowerCase() ||
        log.topics[0]?.toLowerCase() !== transferTopic ||
        !recipientTopic || !/^0x[0-9a-fA-F]{64}$/.test(recipientTopic) ||
        !/^0x[0-9a-fA-F]{64}$/.test(log.data)) return [];

    const recipientAddress = `0x${recipientTopic.slice(-40)}`;
    if (!isAddress(recipientAddress)) return [];
    return [{ tokenContract: log.address, recipientAddress, amount: BigInt(log.data) }];
  });
}

export async function verifyEvmDepositFromRpc(
  input: { transactionHash: string; intent: EvmDepositIntent },
  env: PaymentEnvironment = process.env,
) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(input.transactionHash)) throw new Error("Transaction hash is invalid");

  const chain = input.intent.network === "BASE" ? base : polygon;
  const client = createPublicClient({ chain, transport: http(rpcUrl(input.intent.network, env), { retryCount: 2, timeout: 10_000 }) });
  const chainId = await client.getChainId();
  if (chainId !== input.intent.chainId) throw new Error("Configured RPC returned an unexpected chain ID");

  let receipt;
  try {
    receipt = await client.getTransactionReceipt({ hash: input.transactionHash as Hash });
  } catch (error) {
    if (error instanceof Error && error.name === "TransactionReceiptNotFoundError") {
      return verifyEvmDeposit(input.intent, null);
    }
    throw error;
  }
  if (receipt.transactionHash.toLowerCase() !== input.transactionHash.toLowerCase()) {
    throw new Error("RPC receipt hash does not match the requested transaction");
  }

  const [headBlockNumber, canonicalBlock] = await Promise.all([
    client.getBlockNumber(),
    client.getBlock({ blockNumber: receipt.blockNumber }),
  ]);
  const observation: EvmDepositObservation = {
    transactionHash: receipt.transactionHash,
    chainId,
    receiptStatus: receipt.status === "success" ? "success" : "reverted",
    receiptBlockNumber: receipt.blockNumber,
    receiptTimestamp: canonicalBlock.timestamp,
    receiptBlockHash: receipt.blockHash,
    canonicalBlockHash: canonicalBlock.hash,
    headBlockNumber,
    transfers: decodeTransfers(receipt.logs, input.intent.tokenContract),
  };

  return verifyEvmDeposit(input.intent, observation);
}