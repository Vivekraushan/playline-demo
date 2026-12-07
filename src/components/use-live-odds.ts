"use client";

import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { matches } from "@/lib/mock-data";
import { useBetSlip } from "@/store/bet-slip";

export type OddsTick = { key: string; odds: number; direction: "up" | "down"; stamp: number };

export function useLiveOdds() {
  const [ticks, setTicks] = useState<Record<string, OddsTick>>({});
  const updateSlipOdds = useBetSlip((state) => state.updateOdds);

  useEffect(() => {
    const apply = (key: string, odds: number) => {
      if (!key || !Number.isFinite(odds) || odds < 1.05 || odds > 1000) return;
      setTicks((current) => ({
        ...current,
        [key]: { key, odds, direction: odds >= (current[key]?.odds ?? odds) ? "up" : "down", stamp: Date.now() },
      }));
      updateSlipOdds(key, odds);
    };

    const socketUrl = process.env.NEXT_PUBLIC_ODDS_SOCKET_URL;
    if (socketUrl) {
      const socket = io(socketUrl, { transports: ["websocket"], reconnectionAttempts: 3, timeout: 2500 });
      socket.on("odds:update", (tick: { key: string; odds: number }) => apply(tick.key, tick.odds));
      const fallback = window.setInterval(() => {
        if (!socket.connected) {
          const match = matches[Math.floor(Math.random() * matches.length)];
          const market = match.markets[0];
          const pick = market.picks[Math.floor(Math.random() * market.picks.length)];
          const key = `${match.id}:${market.id}:${pick.id}`;
          apply(key, Number(Math.max(1.05, pick.odds + (Math.random() - 0.49) * 0.06).toFixed(2)));
        }
      }, 4200);
      return () => { window.clearInterval(fallback); socket.disconnect(); };
    }

    const timer = window.setInterval(() => {
      const match = matches[Math.floor(Math.random() * matches.length)];
      const market = match.markets[0];
      const pick = market.picks[Math.floor(Math.random() * market.picks.length)];
      const key = `${match.id}:${market.id}:${pick.id}`;
      apply(key, Number(Math.max(1.05, pick.odds + (Math.random() - 0.49) * 0.06).toFixed(2)));
    }, 4200);
    return () => window.clearInterval(timer);
  }, [updateSlipOdds]);

  return ticks;
}
