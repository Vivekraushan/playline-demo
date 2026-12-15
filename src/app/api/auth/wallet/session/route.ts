import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedWallet } from "@/lib/payments/wallet-auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const wallet = await getAuthenticatedWallet(request);
  return NextResponse.json(wallet ? { authenticated: true, address: wallet.address } : { authenticated: false }, {
    headers: { "Cache-Control": "no-store" },
  });
}
