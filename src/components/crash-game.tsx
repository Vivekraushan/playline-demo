"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, ShieldCheck } from "lucide-react";
import { sha256 as sha256Fallback } from "js-sha256";

async function sha256(value: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const bytes = new TextEncoder().encode(value);
    const digest = await subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  return sha256Fallback(value);
}

function randomSeed(): string {
  if (globalThis.crypto?.getRandomValues) {
    const values = globalThis.crypto.getRandomValues(new Uint8Array(24));
    return Array.from(values, (value) => value.toString(16).padStart(2, "0")).join("");
  }
  return Array.from({ length: 24 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, "0")).join("");
}

type Round = { serverSeed: string; clientSeed: string; nonce: number; hash: string; multiplier: number };

export default function CrashGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<number | null>(null);
  const [serverSeed, setServerSeed] = useState("");
  const [clientSeed] = useState("playline-demo-client");
  const [commitment, setCommitment] = useState("Generating SHA-256 commitment…");
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<Round | null>(null);
  const [phase, setPhase] = useState<"ready" | "flying" | "crashed">("ready");
  const [multiplier, setMultiplier] = useState(1);
  const [flightDuration, setFlightDuration] = useState(1);
  const startRef = useRef(0);

  const commitSeed = useCallback(async (seed: string) => {
    setCommitment(await sha256(seed));
  }, []);

  useEffect(() => {
    const seed = randomSeed();
    setServerSeed(seed);
    void commitSeed(seed);
  }, [commitSeed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const draw = (timestamp: number) => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(bounds.width * ratio) || canvas.height !== Math.round(bounds.height * ratio)) {
        canvas.width = Math.round(bounds.width * ratio);
        canvas.height = Math.round(bounds.height * ratio);
      }
      const width = bounds.width;
      const height = bounds.height;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);

      context.strokeStyle = "rgba(180, 214, 154, .08)";
      context.lineWidth = 1;
      for (let x = 0; x < width; x += 38) { context.beginPath(); context.moveTo(x, 0); context.lineTo(x, height); context.stroke(); }
      for (let y = 16; y < height; y += 34) { context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke(); }

      const elapsed = phase === "flying" ? Math.max(0, (timestamp - startRef.current) / 1000) : phase === "crashed" ? flightDuration : 0;
      const progress = Math.min(1, elapsed / Math.max(flightDuration, 1));
      const endX = Math.max(42, width - 25);
      const x = 32 + (endX - 32) * progress;
      const y = height - 34 - (height - 72) * Math.pow(progress, 1.45);

      context.beginPath();
      context.moveTo(30, height - 33);
      context.lineTo(x, y);
      context.strokeStyle = phase === "crashed" ? "#fa6f79" : "#c6f36b";
      context.lineWidth = 2.4;
      context.shadowColor = phase === "crashed" ? "#fa6f79" : "#c6f36b";
      context.shadowBlur = 12;
      context.stroke();
      context.shadowBlur = 0;

      context.beginPath();
      context.arc(x, y, 4, 0, Math.PI * 2);
      context.fillStyle = phase === "crashed" ? "#fa6f79" : "#e9ffba";
      context.fill();
      context.font = "19px Arial";
      context.fillText("✈", x - 6, y - 10);

      if (phase === "flying") {
        const liveMultiplier = Math.min(99, Math.exp(elapsed * 0.56));
        setMultiplier((current) => Math.abs(current - liveMultiplier) > 0.025 ? liveMultiplier : current);
      }
      frameRef.current = window.requestAnimationFrame(draw);
    };

    frameRef.current = window.requestAnimationFrame(draw);
    return () => { if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current); };
  }, [phase, flightDuration]);

  const startRound = async () => {
    if (!serverSeed || phase === "flying") return;
    const nextRound = round + 1;
    const hash = await sha256(`${serverSeed}:${clientSeed}:${nextRound}`);
    const hashValue = BigInt(`0x${hash.slice(0, 13)}`);
    const range = BigInt(2 ** 52);
    const fraction = Number(hashValue) / Number(range);
    const exactMultiplier = fraction >= 0.99
      ? 1
      : Math.max(1, Math.floor((0.99 / (1 - fraction)) * 100) / 100);
    const duration = Math.max(1.05, Math.min(9, Math.log(exactMultiplier) / 0.56));
    setResult({ serverSeed, clientSeed, nonce: nextRound, hash, multiplier: exactMultiplier });
    setRound(nextRound);
    setMultiplier(1);
    setFlightDuration(duration);
    setPhase("flying");
    startRef.current = performance.now();
    window.setTimeout(() => { setPhase("crashed"); setMultiplier(exactMultiplier); }, duration * 1000);
    const nextSeed = randomSeed();
    setServerSeed(nextSeed);
    void commitSeed(nextSeed);
  };

  return <div className="crash-game">
    <div className="crash-stage"><canvas ref={canvasRef} aria-label="Animated crash game trajectory" /><span className="crash-status">{phase === "ready" ? "ROUND READY" : phase === "flying" ? "IN FLIGHT" : "ROUND ENDED"}</span><strong className={`crash-multiplier ${phase === "crashed" ? "crashed" : ""}`}>{phase === "crashed" ? `${result?.multiplier.toFixed(2)}x` : `${multiplier.toFixed(2)}x`}</strong></div>
    <div className="crash-controls"><div className="crash-hash"><ShieldCheck size={12} /> <b>Next round commitment</b> · {commitment}</div><button className="button button-primary crash-button" onClick={startRound} disabled={phase === "flying" || !serverSeed}>{phase === "flying" ? "Round in progress…" : <><RotateCcw size={13} /> {phase === "crashed" ? "Play demo round" : "Start demo round"}</>}</button></div>
    {result && <div className="fairness-result"><span>Round {result.nonce} · server seed revealed</span><code>{result.serverSeed}</code><span>SHA-256 result hash · <code>{result.hash.slice(0, 18)}…</code></span><span className="fairness-verify">Recompute SHA-256(seed:client:round) to verify · no stakes or payouts</span></div>}
  </div>;
}
