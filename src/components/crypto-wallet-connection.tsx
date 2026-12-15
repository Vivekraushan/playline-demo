"use client";

import { useEffect, useState } from "react";
import { useAppKit, useAppKitAccount, useAppKitNetwork } from "@reown/appkit/react";
import { ArrowDownToLine, Copy, ExternalLink, Wallet } from "lucide-react";
import { useSignMessage, useSwitchChain, useWriteContract } from "wagmi";
import { parseUnits, type Address, type Hash } from "viem";

const projectId = process.env.NEXT_PUBLIC_REOWN_PROJECT_ID;
const networks = [{ label: "Base", id: 8453, value: "BASE", assets: ["USDC"] }, { label: "Polygon", id: 137, value: "POLYGON", assets: ["USDC", "USDT"] }] as const;
const transferAbi = [{
  type: "function",
  name: "transfer",
  stateMutability: "nonpayable",
  inputs: [{ name: "to", type: "address" }, { name: "value", type: "uint256" }],
  outputs: [{ name: "", type: "bool" }],
}] as const;

type Invoice = {
  id: string;
  reference: string;
  network: string;
  asset: string;
  chainId: number;
  tokenContract: Address;
  recipientAddress: Address;
  amount: string;
  status: string;
  expiresAt: string;
  transactionHash: string | null;
  confirmations: number;
  requiredConfirmations: number;
};

export function CryptoWalletConnection() {
  if (!projectId) {
    return <p className="dialog-copy">Wallet connection is not configured. Set NEXT_PUBLIC_REOWN_PROJECT_ID to enable it.</p>;
  }

  return <ConnectedWalletControl />;
}

function ConnectedWalletControl() {
  const { open } = useAppKit();
  const { address, isConnected } = useAppKitAccount({ namespace: "eip155" });
  const { caipNetwork } = useAppKitNetwork();
  const { signMessageAsync } = useSignMessage();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync, isPending: isWalletPending } = useWriteContract();
  const [signedInAddress, setSignedInAddress] = useState<string | null>(null);
  const [network, setNetwork] = useState<(typeof networks)[number]["value"]>("BASE");
  const [asset, setAsset] = useState("USDC");
  const [amount, setAmount] = useState("25");
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [transactionHashDraft, setTransactionHashDraft] = useState("");
  const [cryptoBalances, setCryptoBalances] = useState<Array<{ network: string; asset: string; amount: string }>>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/wallet/session", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() as Promise<{ authenticated: boolean; address?: string }> : null)
      .then((session) => { if (active && session?.authenticated) setSignedInAddress(session.address ?? null); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!signedInAddress || !isConnected || !address || signedInAddress.toLowerCase() === address.toLowerCase()) return;
    void fetch("/api/auth/wallet/logout", { method: "POST" });
    setSignedInAddress(null);
    setCryptoBalances([]);
    setInvoice(null);
    setError("Connected wallet changed. Sign in again to continue.");
  }, [address, isConnected, signedInAddress]);

  useEffect(() => {
    if (!signedInAddress) return;
    let active = true;
    void Promise.all([
      fetch("/api/payments/crypto/account", { cache: "no-store" }),
      fetch("/api/payments/crypto/invoices", { cache: "no-store" }),
    ])
      .then(async ([accountResponse, invoiceResponse]) => Promise.all([
        accountResponse.ok ? accountResponse.json() as Promise<{ balances: Array<{ network: string; asset: string; amount: string }> }> : null,
        invoiceResponse.ok ? invoiceResponse.json() as Promise<{ invoices: Invoice[] }> : null,
      ]))
      .then(([accountData, invoiceData]) => {
        if (!active) return;
        if (accountData) setCryptoBalances(accountData.balances);
        const resumable = invoiceData?.invoices.find((item) => item.status === "PENDING" || item.status === "CONFIRMING");
        if (resumable) setInvoice((current) => current ?? resumable);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [signedInAddress, invoice?.status]);

  useEffect(() => {
    if (!invoice?.transactionHash || invoice.status === "COMPLETED" || invoice.status === "REVIEW_REQUIRED") return;
    let active = true;
    let checking = false;
    const verify = async () => {
      if (checking) return;
      checking = true;
      try {
        const response = await fetch(`/api/payments/crypto/invoices/${invoice.id}/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transactionHash: invoice.transactionHash }),
        });
        const result = await response.json() as { status?: string; confirmations?: number; error?: string };
        if (result.status && active) setInvoice((current) => current ? { ...current, status: result.status ?? current.status, confirmations: result.confirmations ?? current.confirmations } : current);
        if (!response.ok) throw new Error(result.error ?? "Transaction verification failed");
      } catch (verificationError) {
        if (active) setError(verificationError instanceof Error ? verificationError.message : "Unable to verify transaction");
      } finally {
        checking = false;
      }
    };
    void verify();
    const timer = window.setInterval(() => { void verify(); }, 6000);
    return () => { active = false; window.clearInterval(timer); };
  }, [invoice?.id, invoice?.transactionHash, invoice?.status]);

  const signIn = async () => {
    if (!address) return;
    setBusy(true);
    setError("");
    try {
      const chainId = Number(caipNetwork?.id);
      if (![8453, 137].includes(chainId)) throw new Error("Switch to Base or Polygon in your wallet first");
      const challengeResponse = await fetch("/api/auth/wallet/challenge", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address, chainId }),
      });
      const challenge = await challengeResponse.json() as { nonce?: string; message?: string; error?: string };
      if (!challengeResponse.ok || !challenge.message || !challenge.nonce) throw new Error(challenge.error ?? "Could not create sign-in challenge");
      const signature = await signMessageAsync({ message: challenge.message });
      const verifyResponse = await fetch("/api/auth/wallet/verify", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nonce: challenge.nonce, message: challenge.message, signature }),
      });
      const verified = await verifyResponse.json() as { address?: string; error?: string };
      if (!verifyResponse.ok || !verified.address) throw new Error(verified.error ?? "Wallet sign-in failed");
      setSignedInAddress(verified.address);
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : "Wallet sign-in failed");
    } finally {
      setBusy(false);
    }
  };

  const createInvoice = async () => {
    if (!address || !signedInAddress || address.toLowerCase() !== signedInAddress.toLowerCase()) {
      setError("Connect and sign in with the same wallet before creating an invoice.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/payments/crypto/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ network, asset, amount }),
      });
      const result = await response.json() as Invoice & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Invoice creation failed");
      setInvoice(result);
      setTransactionHashDraft("");
    } catch (invoiceError) {
      setError(invoiceError instanceof Error ? invoiceError.message : "Invoice creation failed");
    } finally {
      setBusy(false);
    }
  };

  const sendDeposit = async () => {
    if (!invoice || !address || !signedInAddress || address.toLowerCase() !== signedInAddress.toLowerCase()) {
      setError("Reconnect the wallet used to create this invoice before paying.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (Number(caipNetwork?.id) !== invoice.chainId) await switchChainAsync({ chainId: invoice.chainId as 8453 | 137 });
      const hash = await writeContractAsync({
        address: invoice.tokenContract,
        abi: transferAbi,
        functionName: "transfer",
        args: [invoice.recipientAddress, parseUnits(invoice.amount, 6)],
        chainId: invoice.chainId as 8453 | 137,
      });
      setInvoice((current) => current ? { ...current, transactionHash: hash as Hash, status: "PENDING" } : current);
      setTransactionHashDraft(hash);
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Wallet transfer was not submitted");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    await fetch("/api/auth/wallet/logout", { method: "POST" });
    setSignedInAddress(null);
    setCryptoBalances([]);
    setInvoice(null);
    setTransactionHashDraft("");
  };

  const selectedNetwork = networks.find((item) => item.value === network) ?? networks[0];

  return (
    <div className="crypto-wallet-control">
      <button className="button button-quiet button-wide" onClick={() => open({ view: "Connect", namespace: "eip155" })}>
        <Wallet size={15} /> {isConnected && address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "Connect Trust Wallet"}
      </button>
      {isConnected && <span className="crypto-wallet-network">Connected · {caipNetwork?.name ?? "Network unavailable"}</span>}
      {isConnected && !signedInAddress && <button className="button button-primary button-wide" onClick={() => void signIn()} disabled={busy}>{busy ? "Waiting for wallet…" : "Sign in with wallet"}</button>}
      {signedInAddress && <>
        <span className="crypto-wallet-network">Signed in · {signedInAddress.slice(0, 6)}...{signedInAddress.slice(-4)}</span>
        {cryptoBalances.length > 0 && <div className="crypto-wallet-balances">{cryptoBalances.map((balance) => <span key={`${balance.network}:${balance.asset}`}>{balance.amount} {balance.asset} · {balance.network}</span>)}</div>}
        <button className="button button-quiet button-wide" onClick={() => void signOut()}>Sign out</button>
        <div className="crypto-invoice-form">
          <label>Network<select value={network} onChange={(event) => { const next = event.target.value as typeof network; setNetwork(next); setAsset("USDC"); setInvoice(null); }}><option value="BASE">Base</option><option value="POLYGON">Polygon</option></select></label>
          <label>Asset<select value={asset} onChange={(event) => { setAsset(event.target.value); setInvoice(null); }}>{selectedNetwork.assets.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Amount<input inputMode="decimal" value={amount} onChange={(event) => { setAmount(event.target.value); setInvoice(null); }} /></label>
          <button className="button button-primary button-wide" onClick={() => void createInvoice()} disabled={busy}>{busy ? "Creating invoice…" : "Create deposit invoice"}</button>
        </div>
      </>}
      {invoice && <div className="crypto-invoice">
        <div className="crypto-invoice-heading"><span>Invoice {invoice.reference.slice(0, 10)}</span><span>{invoice.status}</span></div>
        <span>Send exactly <b>{invoice.amount} {invoice.asset}</b> on {invoice.network}</span>
        <code>{invoice.recipientAddress}</code>
        <button className="button button-quiet button-wide" onClick={() => void navigator.clipboard.writeText(invoice.recipientAddress)}><Copy size={14} /> Copy deposit address</button>
        <small>Expires {new Date(invoice.expiresAt).toLocaleString()} · Token transfer only; no approval requested.</small>
        {!invoice.transactionHash && <>
          <button className="button button-primary button-wide" onClick={() => void sendDeposit()} disabled={busy || isWalletPending || invoice.status !== "PENDING"}><ArrowDownToLine size={14} /> {busy || isWalletPending ? "Confirm in wallet…" : `Pay ${invoice.amount} ${invoice.asset}`}</button>
          <label className="crypto-hash-entry">Already sent? Paste transaction hash<input value={transactionHashDraft} onChange={(event) => setTransactionHashDraft(event.target.value.trim())} placeholder="0x…" autoComplete="off" /></label>
          <button className="button button-quiet button-wide" onClick={() => {
            if (!/^0x[0-9a-fA-F]{64}$/.test(transactionHashDraft)) {
              setError("Enter the 32-byte transaction hash from your wallet.");
              return;
            }
            setError("");
            setInvoice((current) => current ? { ...current, transactionHash: transactionHashDraft as Hash } : current);
          }} disabled={busy}>Verify transaction hash</button>
        </>}
        {invoice.transactionHash && <><span className="crypto-wallet-network">{invoice.status} · {invoice.confirmations}/{invoice.requiredConfirmations} confirmations</span><a className="crypto-wallet-network" href={`${invoice.network === "BASE" ? "https://basescan.org" : "https://polygonscan.com"}/tx/${invoice.transactionHash}`} target="_blank" rel="noreferrer">View transaction <ExternalLink size={12} /></a></>}
      </div>}
      {error && <p className="crypto-payment-error" role="alert">{error}</p>}
    </div>
  );
}