import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getAddress, parseUnits } from "viem";
import { getPaymentFeatureFlags } from "@/lib/payment-feature-flags";
import { getPrisma } from "@/lib/prisma";
import { deriveEvmDepositAddress } from "@/lib/payments/derive-evm-address";
import { getEvmDepositIntent } from "@/lib/payments/evm-rpc-verifier";
import type { EvmPaymentAsset, EvmPaymentNetwork } from "@/lib/payments/evm-deposit-verifier";
import { assertSameOrigin, getAuthenticatedWallet } from "@/lib/payments/wallet-auth";

export const runtime = "nodejs";

const supportedPairs: Record<EvmPaymentNetwork, EvmPaymentAsset[]> = {
  BASE: ["USDC"],
  POLYGON: ["USDC", "USDT"],
};

function validateInvoiceInput(body: unknown): { network: EvmPaymentNetwork; asset: EvmPaymentAsset; amount: string } | null {
  if (!body || typeof body !== "object") return null;
  const { network, asset, amount } = body as { network?: unknown; asset?: unknown; amount?: unknown };
  if ((network !== "BASE" && network !== "POLYGON") ||
      (asset !== "USDC" && asset !== "USDT") ||
      !supportedPairs[network].includes(asset) ||
      typeof amount !== "string" || !/^(?:0|[1-9]\d{0,6})(?:\.\d{1,6})?$/.test(amount)) return null;
  try {
    const units = parseUnits(amount, 6);
    if (units <= 0n || units > parseUnits("1000000", 6)) return null;
  } catch {
    return null;
  }
  return { network, asset, amount };
}

function invoiceResponse(invoice: {
  id: string; reference: string; network: string; asset: string; chainId: number;
  tokenContract: string; recipientAddress: string; expectedAmount: Prisma.Decimal;
  status: string; requiredConfirmations: number; confirmations: number; expiresAt: Date;
  transactionHash: string | null; receivedAmount: Prisma.Decimal | null; createdAt: Date;
}) {
  return {
    id: invoice.id,
    reference: invoice.reference,
    network: invoice.network,
    asset: invoice.asset,
    chainId: invoice.chainId,
    tokenContract: invoice.tokenContract,
    recipientAddress: invoice.recipientAddress,
    amount: invoice.expectedAmount.toFixed(6),
    status: invoice.status,
    requiredConfirmations: invoice.requiredConfirmations,
    confirmations: invoice.confirmations,
    expiresAt: invoice.expiresAt.toISOString(),
    transactionHash: invoice.transactionHash,
    receivedAmount: invoice.receivedAmount?.toFixed(6) ?? null,
    createdAt: invoice.createdAt.toISOString(),
  };
}

export async function GET(request: NextRequest) {
  const account = await getAuthenticatedWallet(request);
  if (!account) return NextResponse.json({ error: "Wallet sign-in required" }, { status: 401 });
  const invoices = await getPrisma().evmDepositInvoice.findMany({
    where: { accountId: account.accountId }, orderBy: { createdAt: "desc" }, take: 50,
  });
  return NextResponse.json({ invoices: invoices.map(invoiceResponse) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    if (!getPaymentFeatureFlags().cryptoDeposits) {
      return NextResponse.json({ error: "Crypto deposits are not enabled" }, { status: 503 });
    }
    const account = await getAuthenticatedWallet(request);
    if (!account) return NextResponse.json({ error: "Wallet sign-in required" }, { status: 401 });

    const input = validateInvoiceInput(await request.json());
    if (!input) return NextResponse.json({ error: "Unsupported asset, network, or amount" }, { status: 400 });
    const idempotencyHeader = request.headers.get("idempotency-key");
    if (!idempotencyHeader || !/^[A-Za-z0-9_-]{16,96}$/.test(idempotencyHeader)) {
      return NextResponse.json({ error: "A random Idempotency-Key header is required" }, { status: 400 });
    }
    const idempotencyKey = createHash("sha256").update(`${account.accountId}:${idempotencyHeader}`).digest("hex");
    const prisma = getPrisma();
    const previous = await prisma.evmDepositInvoice.findUnique({ where: { idempotencyKey } });
    if (previous) {
      if (previous.network !== input.network || previous.asset !== input.asset || parseUnits(previous.expectedAmount.toFixed(6), 6) !== parseUnits(input.amount, 6)) {
        return NextResponse.json({ error: "Idempotency key was already used for a different invoice" }, { status: 409 });
      }
      return NextResponse.json(invoiceResponse(previous), { headers: { "Cache-Control": "no-store" } });
    }

    const xpub = process.env.EVM_DEPOSIT_XPUB;
    if (!xpub) return NextResponse.json({ error: "Deposit address service is not configured" }, { status: 503 });
    const reference = randomBytes(16).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 60_000);

    const invoice = await prisma.$transaction(async (tx) => {
      const sequence = await tx.$queryRaw<Array<{ index: number }>>(Prisma.sql`
        UPDATE "EvmAddressSequence"
        SET "nextIndex" = "nextIndex" + 1, "updatedAt" = CURRENT_TIMESTAMP
        WHERE "network" = ${input.network}
        RETURNING "nextIndex" - 1 AS "index"
      `);
      if (sequence.length !== 1) throw new Error("Deposit derivation sequence is not initialized");
      const derivationIndex = sequence[0].index;
      const recipientAddress = deriveEvmDepositAddress(xpub, derivationIndex);
      const intent = getEvmDepositIntent({
        network: input.network, asset: input.asset, recipientAddress, expectedAmount: input.amount,
      });
      const created = await tx.evmDepositInvoice.create({
        data: {
          accountId: account.accountId,
          reference,
          idempotencyKey,
          network: input.network,
          asset: input.asset,
          chainId: intent.chainId,
          tokenContract: getAddress(intent.tokenContract),
          recipientAddress,
          derivationIndex,
          expectedAmount: input.amount,
          requiredConfirmations: intent.requiredConfirmations,
          expiresAt,
        },
      });
      await tx.paymentAuditEvent.create({
        data: {
          accountId: account.accountId,
          action: "CRYPTO_INVOICE_CREATED",
          subject: created.id,
          details: { reference, network: input.network, asset: input.asset, derivationIndex },
        },
      });
      return created;
    }, { isolationLevel: "Serializable" });

    return NextResponse.json(invoiceResponse(invoice), { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Crypto invoice creation failed", error instanceof Error ? error.name : "unknown_error");
    return NextResponse.json({ error: "Unable to create deposit invoice" }, { status: 503 });
  }
}
