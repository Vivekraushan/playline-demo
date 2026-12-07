"use client";

import { useMemo } from "react";
import { ArrowDown, Check, ChevronDown, CircleHelp, LockKeyhole, Minus, Plus, Trash2, X } from "lucide-react";
import { formatOdds, useBetSlip } from "@/store/bet-slip";
import { money } from "@/lib/utils";

export function BetSlip({ mobile = false }: { mobile?: boolean }) {
  const picks = useBetSlip((state) => state.picks);
  const stake = useBetSlip((state) => state.stake);
  const balance = useBetSlip((state) => state.balance);
  const betType = useBetSlip((state) => state.betType);
  const oddsFormat = useBetSlip((state) => state.oddsFormat);
  const setStake = useBetSlip((state) => state.setStake);
  const setBetType = useBetSlip((state) => state.setBetType);
  const removePick = useBetSlip((state) => state.removePick);
  const clearSlip = useBetSlip((state) => state.clearSlip);
  const setMobileSlipOpen = useBetSlip((state) => state.setMobileSlipOpen);
  const mobileSlipOpen = useBetSlip((state) => state.mobileSlipOpen);
  const multiplier = useMemo(() => picks.reduce((total, pick) => total * pick.odds, 1), [picks]);
  const payout = picks.length ? stake * multiplier : 0;
  const betTypes = ["single", "accumulator", "system"] as const;

  return <aside className={`betslip ${mobile ? `mobile-betslip ${mobileSlipOpen ? "open" : ""}` : "desktop-betslip"}`} aria-label="Bet slip">
    <div className="slip-heading"><div className="slip-title"><span>Bet slip</span><span className="slip-count">{picks.length}</span></div><div className="slip-heading-actions">{picks.length > 0 && <button className="text-button" onClick={clearSlip}><Trash2 size={13} /> Clear</button>}{mobile && <button className="icon-button" aria-label="Close bet slip" onClick={() => setMobileSlipOpen(false)}><X size={18} /></button>}</div></div>
    <div className="bet-type-tabs" role="tablist" aria-label="Bet type">
      {betTypes.map((type) => <button key={type} className={betType === type ? "active" : ""} onClick={() => setBetType(type)}>{type === "accumulator" ? "Acca" : type.charAt(0).toUpperCase() + type.slice(1)}</button>)}
    </div>
    {picks.length ? <>
      <div className="slip-picks">
        {picks.map((pick) => <div className="slip-pick" key={pick.key}>
          <div className="pick-info"><span className="pick-market">{pick.market}</span><strong>{pick.selection}</strong><span className="pick-event">{pick.matchName}</span></div>
          <div className="pick-actions"><b>{formatOdds(pick.odds, oddsFormat)}</b><button aria-label={`Remove ${pick.selection}`} onClick={() => removePick(pick.key)}><X size={14} /></button></div>
        </div>)}
      </div>
      <div className="stake-panel"><div className="stake-label-row"><label htmlFor="stake-input">Stake</label><span>Available <b>{money(balance)}</b></span></div><div className="stake-input-wrap"><span>$</span><input id="stake-input" type="number" min="0" step="0.5" value={stake} onChange={(event) => setStake(Number(event.target.value))} /><button aria-label="Decrease stake" onClick={() => setStake(Math.max(0, stake - 5))}><Minus size={14} /></button><button aria-label="Increase stake" onClick={() => setStake(stake + 5)}><Plus size={14} /></button></div><div className="quick-stakes">{[10, 25, 50, 100].map((amount) => <button key={amount} onClick={() => setStake(amount)}>${amount}</button>)}</div></div>
      <div className="payout-summary"><div><span>Total odds</span><strong>{formatOdds(multiplier, oddsFormat)}</strong></div><div><span>Potential return <CircleHelp size={12} /></span><strong className="return-amount">{money(payout)}</strong></div></div>
      <button className="button button-primary place-bet" disabled aria-label="Wagering disabled"><LockKeyhole size={15} /> Demo only · wagering disabled</button>
      <p className="slip-disclaimer"><Check size={12} /> Your selections are saved locally for this preview.</p>
    </> : <div className="empty-slip"><div className="empty-slip-art"><ArrowDown size={22} /></div><strong>Your slip is empty</strong><p>Tap any odds to add a selection.<br />Your picks will show up here.</p><span className="slip-hint"><ChevronDown size={13} /> Fast · simple · secure</span></div>}
    {mobile && <div className="mobile-slip-disclaimer">Demo mode · no real-money betting</div>}
  </aside>;
}
