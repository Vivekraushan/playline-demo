import { create } from "zustand";

export type OddsFormat = "decimal" | "fractional" | "american";
export type SlipPick = {
  key: string;
  matchId: string;
  matchName: string;
  market: string;
  selection: string;
  odds: number;
};

type BetSlipState = {
  picks: SlipPick[];
  stake: number;
  betType: "single" | "accumulator" | "system";
  oddsFormat: OddsFormat;
  balance: number;
  mobileSlipOpen: boolean;
  togglePick: (pick: SlipPick) => void;
  removePick: (key: string) => void;
  updateOdds: (key: string, odds: number) => void;
  setStake: (stake: number) => void;
  setBetType: (type: BetSlipState["betType"]) => void;
  setOddsFormat: (format: OddsFormat) => void;
  setMobileSlipOpen: (open: boolean) => void;
  clearSlip: () => void;
};

export const useBetSlip = create<BetSlipState>((set) => ({
  picks: [],
  stake: 10,
  betType: "single",
  oddsFormat: "decimal",
  balance: 2500,
  mobileSlipOpen: false,
  togglePick: (pick) => set((state) => {
    const exists = state.picks.some((item) => item.key === pick.key);
    if (exists) return { picks: state.picks.filter((item) => item.key !== pick.key) };
    const sameMatch = state.picks.some((item) => item.matchId === pick.matchId);
    const picks = [...state.picks.filter((item) => item.matchId !== pick.matchId), pick];
    return { picks, mobileSlipOpen: true, ...(sameMatch ? {} : {}) };
  }),
  removePick: (key) => set((state) => ({ picks: state.picks.filter((item) => item.key !== key) })),
  updateOdds: (key, odds) => set((state) => ({ picks: state.picks.map((item) => item.key === key ? { ...item, odds } : item) })),
  setStake: (stake) => set({ stake: Number.isFinite(stake) ? Math.max(0, stake) : 0 }),
  setBetType: (betType) => set({ betType }),
  setOddsFormat: (oddsFormat) => set({ oddsFormat }),
  setMobileSlipOpen: (mobileSlipOpen) => set({ mobileSlipOpen }),
  clearSlip: () => set({ picks: [] }),
}));

export function formatOdds(odds: number, format: OddsFormat): string {
  if (format === "american") {
    const value = odds >= 2 ? Math.round((odds - 1) * 100) : -Math.round(100 / (odds - 1));
    return value > 0 ? `+${value}` : `${value}`;
  }
  if (format === "fractional") {
    const profit = odds - 1;
    const denominator = 100;
    let numerator = Math.round(profit * denominator);
    let divisor = denominator;
    for (let i = numerator; i > 1; i--) {
      if (numerator % i === 0 && denominator % i === 0) {
        numerator /= i;
        divisor /= i;
      }
    }
    return `${numerator}/${divisor}`;
  }
  return odds.toFixed(2);
}
