import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { getAddress, recoverMessageAddress, type Hex } from "viem";
import type { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";

const SESSION_COOKIE = "playline_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const ALLOWED_CHAIN_IDS = new Set([8453, 137]);

function configuredOrigin(): URL {
  const value = process.env.NEXT_PUBLIC_APP_URL;
  if (!value) throw new Error("NEXT_PUBLIC_APP_URL is required for wallet authentication");
  const origin = new URL(value);
  if (origin.protocol !== "https:" && !(origin.protocol === "http:" && origin.hostname === "localhost")) {
    throw new Error("NEXT_PUBLIC_APP_URL must use HTTPS outside local development");
  }
  return origin;
}

export function assertSameOrigin(request: NextRequest): void {
  const requestOrigin = request.headers.get("origin");
  if (!requestOrigin || new URL(requestOrigin).origin !== configuredOrigin().origin) {
    throw new Error("Request origin is not allowed");
  }
}

export async function createWalletChallenge(addressInput: string, chainId: number) {
  if (!ALLOWED_CHAIN_IDS.has(chainId)) throw new Error("Wallet authentication chain is not supported");
  const address = getAddress(addressInput);
  const origin = configuredOrigin();
  const nonce = randomBytes(24).toString("hex");
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + 5 * 60_000);
  const message = `${origin.host} wants you to sign in with your Ethereum account:\n${address}\n\nSign in to Playline. This signature does not authorize a token transfer.\n\nURI: ${origin.origin}\nVersion: 1\nChain ID: ${chainId}\nNonce: ${nonce}\nIssued At: ${issuedAt.toISOString()}\nExpiration Time: ${expiresAt.toISOString()}`;
  const prisma = getPrisma();

  await prisma.$transaction([
    prisma.evmAuthChallenge.create({ data: { address, nonce, domain: origin.host, message, chainId, expiresAt } }),
    prisma.paymentAuditEvent.create({ data: { action: "WALLET_CHALLENGE_CREATED", subject: address, details: { chainId } } }),
  ]);
  return { nonce, message, expiresAt: expiresAt.toISOString() };
}

export async function verifyWalletChallenge(input: { nonce: string; message: string; signature: Hex }) {
  const prisma = getPrisma();
  const challenge = await prisma.evmAuthChallenge.findUnique({ where: { nonce: input.nonce } });
  if (!challenge || challenge.consumedAt || challenge.expiresAt <= new Date() || challenge.message !== input.message) {
    throw new Error("Wallet challenge is expired, used, or invalid");
  }
  if (!/^0x[0-9a-fA-F]+$/.test(input.signature)) throw new Error("Wallet signature is invalid");

  const recoveredAddress = getAddress(await recoverMessageAddress({ message: challenge.message, signature: input.signature }));
  if (recoveredAddress !== challenge.address) throw new Error("Wallet signature does not match the challenge address");

  const sessionToken = randomBytes(32).toString("base64url");
  const sessionTokenHash = createHash("sha256").update(sessionToken).digest("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);

  const account = await prisma.$transaction(async (tx) => {
    const consumed = await tx.evmAuthChallenge.updateMany({
      where: { id: challenge.id, consumedAt: null, expiresAt: { gt: now } },
      data: { consumedAt: now },
    });
    if (consumed.count !== 1) throw new Error("Wallet challenge has already been used");

    const walletAccount = await tx.evmWalletAccount.upsert({
      where: { address: recoveredAddress },
      create: { address: recoveredAddress },
      update: {},
    });
    await tx.evmWalletSession.create({ data: { accountId: walletAccount.id, tokenHash: sessionTokenHash, expiresAt } });
    await tx.paymentAuditEvent.create({
      data: { accountId: walletAccount.id, action: "WALLET_SESSION_CREATED", subject: walletAccount.address, details: { chainId: challenge.chainId } },
    });
    return walletAccount;
  }, { isolationLevel: "Serializable" });

  return { accountId: account.id, address: account.address, token: sessionToken, expiresAt, maxAge: SESSION_TTL_SECONDS };
}

export async function getAuthenticatedWallet(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const session = await getPrisma().evmWalletSession.findUnique({
    where: { tokenHash },
    include: { account: true },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
  return { accountId: session.account.id, address: session.account.address, sessionId: session.id };
}

export async function revokeWalletSession(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await getPrisma().evmWalletSession.updateMany({ where: { tokenHash, revokedAt: null }, data: { revokedAt: new Date() } });
}

export function setWalletSessionCookie(response: NextResponse, token: string, maxAge: number): void {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge,
  });
}

export function clearWalletSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}
