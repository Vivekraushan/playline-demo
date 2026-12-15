import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthenticatedWallet } from "@/lib/payments/wallet-auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const account = await getAuthenticatedWallet(request);
  if (!account) return NextResponse.json({ error: "Wallet sign-in required" }, { status: 401 });

  const prisma = getPrisma();
  const [balances, entries] = await Promise.all([
    prisma.evmCryptoBalance.findMany({ where: { accountId: account.accountId }, orderBy: [{ network: "asc" }, { asset: "asc" }] }),
    prisma.evmCryptoLedgerEntry.findMany({ where: { accountId: account.accountId }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  return NextResponse.json({
    address: account.address,
    balances: balances.map((item) => ({ network: item.network, asset: item.asset, amount: item.amount.toFixed(6) })),
    transactions: entries.map((item) => ({
      network: item.network,
      asset: item.asset,
      amount: item.amount.toFixed(6),
      transactionHash: item.transactionHash,
      createdAt: item.createdAt.toISOString(),
    })),
  }, { headers: { "Cache-Control": "no-store" } });
}
