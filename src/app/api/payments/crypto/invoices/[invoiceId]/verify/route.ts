import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getPaymentFeatureFlags } from "@/lib/payment-feature-flags";
import { getPrisma } from "@/lib/prisma";
import { getAuthenticatedWallet, assertSameOrigin } from "@/lib/payments/wallet-auth";
import { getEvmDepositIntent, verifyEvmDepositFromRpc } from "@/lib/payments/evm-rpc-verifier";
import type { EvmPaymentAsset, EvmPaymentNetwork } from "@/lib/payments/evm-deposit-verifier";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ invoiceId: string }> },
) {
  try {
    assertSameOrigin(request);
    if (!getPaymentFeatureFlags().cryptoDeposits) {
      return NextResponse.json({ error: "Crypto deposits are not enabled" }, { status: 503 });
    }
    const account = await getAuthenticatedWallet(request);
    if (!account) return NextResponse.json({ error: "Wallet sign-in required" }, { status: 401 });
    const { invoiceId } = await context.params;
    if (!/^[a-zA-Z0-9_-]{10,40}$/.test(invoiceId)) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });

    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || typeof (body as { transactionHash?: unknown }).transactionHash !== "string") {
      return NextResponse.json({ error: "Transaction hash is required" }, { status: 400 });
    }
    const transactionHash = (body as { transactionHash: string }).transactionHash;
    if (!/^0x[0-9a-fA-F]{64}$/.test(transactionHash)) return NextResponse.json({ error: "Invalid transaction hash" }, { status: 400 });

    const prisma = getPrisma();
    const invoice = await prisma.evmDepositInvoice.findFirst({ where: { id: invoiceId, accountId: account.accountId } });
    if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    if (invoice.status === "COMPLETED") {
      return NextResponse.json({ status: "COMPLETED", transactionHash: invoice.transactionHash, receivedAmount: invoice.receivedAmount?.toFixed(6) });
    }

    const intent = getEvmDepositIntent({
      network: invoice.network as EvmPaymentNetwork,
      asset: invoice.asset as EvmPaymentAsset,
      recipientAddress: invoice.recipientAddress,
      expectedAmount: invoice.expectedAmount.toFixed(6),
      expiresAt: Math.floor(invoice.expiresAt.getTime() / 1000),
    });
    if (intent.chainId !== invoice.chainId || intent.tokenContract.toLowerCase() !== invoice.tokenContract.toLowerCase()) {
      return NextResponse.json({ error: "Invoice payment configuration no longer matches server configuration" }, { status: 503 });
    }

    const verification = await verifyEvmDepositFromRpc({ transactionHash, intent });
    if (verification.status === "PENDING") {
      return NextResponse.json({ status: "PENDING", confirmations: 0 }, { headers: { "Cache-Control": "no-store" } });
    }

    if (verification.status === "EXPIRED") {
      const state = await prisma.$transaction(async (tx) => {
        const updated = await tx.evmDepositInvoice.updateMany({
          where: { id: invoice.id, status: { in: ["PENDING", "CONFIRMING"] } },
          data: { status: "REVIEW_REQUIRED", transactionHash: verification.transactionHash, receivedAmount: verification.receivedAmount, confirmations: verification.confirmations },
        });
        if (updated.count !== 1) return (await tx.evmDepositInvoice.findUnique({ where: { id: invoice.id }, select: { status: true } }))?.status ?? "UNKNOWN";
        await tx.paymentAuditEvent.create({
          data: { accountId: account.accountId, action: "CRYPTO_DEPOSIT_REVIEW", subject: invoice.id, details: { reason: "confirmed_after_expiry", transactionHash: verification.transactionHash, confirmations: verification.confirmations } },
        });
        return "REVIEW_REQUIRED";
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      if (state === "COMPLETED") return NextResponse.json({ status: "COMPLETED" }, { headers: { "Cache-Control": "no-store" } });
      return NextResponse.json({ status: "REVIEW_REQUIRED", message: "Transfer arrived after invoice expiry and has not been credited." }, { status: 409 });
    }

    if (verification.status === "CONFIRMING") {
      if (invoice.transactionHash && invoice.transactionHash.toLowerCase() !== verification.transactionHash.toLowerCase()) {
        const state = await prisma.$transaction(async (tx) => {
          const updated = await tx.evmDepositInvoice.updateMany({ where: { id: invoice.id, status: { in: ["PENDING", "CONFIRMING"] } }, data: { status: "REVIEW_REQUIRED" } });
          if (updated.count !== 1) return (await tx.evmDepositInvoice.findUnique({ where: { id: invoice.id }, select: { status: true } }))?.status ?? "UNKNOWN";
          await tx.paymentAuditEvent.create({ data: { accountId: account.accountId, action: "CRYPTO_DEPOSIT_REVIEW", subject: invoice.id, details: { reason: "different_transaction_hash", reportedTransactionHash: verification.transactionHash } } });
          return "REVIEW_REQUIRED";
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        if (state === "COMPLETED") return NextResponse.json({ status: "COMPLETED" }, { headers: { "Cache-Control": "no-store" } });
        return NextResponse.json({ error: "Multiple matching transfers require support review" }, { status: 409 });
      }
      const state = await prisma.$transaction(async (tx) => {
        const updated = await tx.evmDepositInvoice.updateMany({
          where: {
            id: invoice.id,
            status: { in: ["PENDING", "CONFIRMING"] },
            OR: [{ transactionHash: null }, { transactionHash: verification.transactionHash }],
          },
          data: { status: "CONFIRMING", transactionHash: verification.transactionHash, receivedAmount: verification.receivedAmount, confirmations: verification.confirmations },
        });
        if (updated.count !== 1) {
          const current = await tx.evmDepositInvoice.findUnique({ where: { id: invoice.id }, select: { status: true } });
          return current?.status ?? "UNKNOWN";
        }
        await tx.paymentAuditEvent.create({
          data: { accountId: account.accountId, action: "CRYPTO_DEPOSIT_CONFIRMING", subject: invoice.id, details: { transactionHash: verification.transactionHash, confirmations: verification.confirmations } },
        });
        return "CONFIRMING";
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      if (state === "COMPLETED") return NextResponse.json({ status: "COMPLETED", transactionHash: verification.transactionHash, receivedAmount: verification.receivedAmount }, { headers: { "Cache-Control": "no-store" } });
      if (state !== "CONFIRMING") return NextResponse.json({ status: state }, { status: 409, headers: { "Cache-Control": "no-store" } });
      return NextResponse.json({ status: "CONFIRMING", confirmations: verification.confirmations, requiredConfirmations: invoice.requiredConfirmations }, { headers: { "Cache-Control": "no-store" } });
    }

    const completed = await prisma.$transaction(async (tx) => {
      const current = await tx.evmDepositInvoice.findUnique({ where: { id: invoice.id } });
      if (!current) throw new Error("Invoice not found");
      if (current.status === "COMPLETED") return { status: "COMPLETED" as const, amount: current.receivedAmount?.toFixed(6) ?? "0.000000" };
      if (current.status !== "PENDING" && current.status !== "CONFIRMING") {
        return { status: "REVIEW_REQUIRED" as const, amount: verification.receivedAmount };
      }
      if (current.transactionHash && current.transactionHash.toLowerCase() !== verification.transactionHash.toLowerCase()) {
        await tx.evmDepositInvoice.updateMany({ where: { id: invoice.id, status: { in: ["PENDING", "CONFIRMING"] } }, data: { status: "REVIEW_REQUIRED" } });
        await tx.paymentAuditEvent.create({ data: { accountId: account.accountId, action: "CRYPTO_DEPOSIT_REVIEW", subject: invoice.id, details: { reason: "different_transaction_hash" } } });
        return { status: "REVIEW_REQUIRED" as const, amount: verification.receivedAmount };
      }

      const idempotencyKey = `${invoice.network}:${verification.transactionHash.toLowerCase()}`;
      await tx.evmCryptoBalance.upsert({
        where: { accountId_network_asset: { accountId: account.accountId, network: invoice.network, asset: invoice.asset } },
        create: { accountId: account.accountId, network: invoice.network, asset: invoice.asset, amount: verification.receivedAmount },
        update: { amount: { increment: verification.receivedAmount }, version: { increment: 1 } },
      });
      await tx.evmCryptoLedgerEntry.create({
        data: {
          accountId: account.accountId,
          invoiceId: invoice.id,
          network: invoice.network,
          asset: invoice.asset,
          amount: verification.receivedAmount,
          transactionHash: verification.transactionHash.toLowerCase(),
          idempotencyKey,
        },
      });
      await tx.evmDepositInvoice.update({
        where: { id: invoice.id },
        data: {
          status: "COMPLETED",
          transactionHash: verification.transactionHash.toLowerCase(),
          receivedAmount: verification.receivedAmount,
          confirmations: verification.confirmations,
          verifiedAt: new Date(),
        },
      });
      await tx.paymentAuditEvent.create({
        data: {
          accountId: account.accountId,
          action: "CRYPTO_DEPOSIT_CREDITED",
          subject: invoice.id,
          details: { network: invoice.network, asset: invoice.asset, transactionHash: verification.transactionHash, amount: verification.receivedAmount },
        },
      });
      return { status: "COMPLETED" as const, amount: verification.receivedAmount };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (completed.status === "REVIEW_REQUIRED") return NextResponse.json({ status: completed.status }, { status: 409 });
    return NextResponse.json({ status: "COMPLETED", asset: invoice.asset, network: invoice.network, amount: completed.amount }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Crypto invoice verification failed", error instanceof Error ? error.name : "unknown_error");
    return NextResponse.json({ error: "Unable to verify this transaction. It has not been credited." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
