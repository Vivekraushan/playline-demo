import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, createWalletChallenge } from "@/lib/payments/wallet-auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    const { address, chainId } = body as { address?: unknown; chainId?: unknown };
    if (typeof address !== "string" || address.length > 42 || typeof chainId !== "number") {
      return NextResponse.json({ error: "Wallet address and chain ID are required" }, { status: 400 });
    }
    const challenge = await createWalletChallenge(address, chainId);
    return NextResponse.json(challenge, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status = message.includes("origin") ? 403 : message.includes("supported") || message.includes("address") ? 400 : 503;
    return NextResponse.json({ error: status === 400 ? "Wallet address or chain is invalid" : "Unable to create wallet challenge" }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
