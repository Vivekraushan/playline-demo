import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, clearWalletSessionCookie, revokeWalletSession } from "@/lib/payments/wallet-auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    await revokeWalletSession(request);
    const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    clearWalletSessionCookie(response);
    return response;
  } catch {
    return NextResponse.json({ error: "Unable to end wallet session" }, { status: 403 });
  }
}
