import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, setWalletSessionCookie, verifyWalletChallenge } from "@/lib/payments/wallet-auth";
import type { Hex } from "viem";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    const { nonce, message, signature } = body as { nonce?: unknown; message?: unknown; signature?: unknown };
    if (typeof nonce !== "string" || nonce.length > 64 || typeof message !== "string" || message.length > 1200 ||
        typeof signature !== "string" || signature.length > 140) {
      return NextResponse.json({ error: "Wallet challenge fields are invalid" }, { status: 400 });
    }
    const session = await verifyWalletChallenge({ nonce, message, signature: signature as Hex });
    const response = NextResponse.json({ address: session.address }, { headers: { "Cache-Control": "no-store" } });
    setWalletSessionCookie(response, session.token, session.maxAge);
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Wallet verification failed";
    const status = message.includes("origin") ? 403 : 401;
    return NextResponse.json({ error: status === 403 ? "Request origin is not allowed" : "Wallet challenge verification failed" }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
