"use client";

import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowDownUp, ChevronRight, Clock3, Radio, TrendingDown, TrendingUp } from "lucide-react";
import { matches, type Match } from "@/lib/mock-data";
import { formatOdds, useBetSlip } from "@/store/bet-slip";
import { useLiveOdds, type OddsTick } from "@/components/use-live-odds";

function MatchRow({ match, ticks }: { match: Match; ticks: Record<string, OddsTick> }) {
  const oddsFormat = useBetSlip((state) => state.oddsFormat);
  const picks = useBetSlip((state) => state.picks);
  const togglePick = useBetSlip((state) => state.togglePick);
  const market = match.markets[0];
  const score = match.live ? `${match.live.home} : ${match.live.away}` : undefined;

  return <article className="match-card" id={match.live ? "live" : undefined}>
    <div className="match-card-top">
      <div className="league-name"><span className="league-icon">{match.sport === "Football" ? "⚽" : match.sport === "Tennis" ? "🎾" : match.sport === "Basketball" ? "🏀" : "🏏"}</span><span>{match.league}</span></div>
      {match.live ? <span className="live-pill"><span className="live-pulse" />LIVE <span>{match.live.minute}</span></span> : <span className="start-time"><Clock3 size={13} />{match.startsAt}</span>}
    </div>
    <div className="match-main">
      <div className="teams-column">
        <div className="team-line"><span className={`team-crest crest-${match.homeMark.toLowerCase()}`}>{match.homeMark}</span><span>{match.home}</span>{score && <b>{match.live?.home}</b>}</div>
        <div className="team-line"><span className={`team-crest crest-${match.awayMark.toLowerCase()}`}>{match.awayMark}</span><span>{match.away}</span>{score && <b>{match.live?.away}</b>}</div>
      </div>
      <div className="market-column">
        <div className="market-label">{market.label}</div>
        <div className="odds-row">
          {market.picks.map((pick) => {
            const key = `${match.id}:${market.id}:${pick.id}`;
            const odds = ticks[key]?.odds ?? pick.odds;
            const selected = picks.some((item) => item.key === key);
            const tick = ticks[key];
            return <button key={pick.id} className={`odd-button ${selected ? "selected" : ""} ${tick && Date.now() - tick.stamp < 1100 ? `flash-${tick.direction}` : ""}`} onClick={() => togglePick({ key, matchId: match.id, matchName: `${match.home} v ${match.away}`, market: market.label, selection: `${pick.label} · ${pick.label === "1" ? match.home : pick.label === "2" ? match.away : "Draw"}`, odds })} aria-pressed={selected}>
              <span>{pick.label}</span><strong>{formatOdds(odds, oddsFormat)}</strong>
              {tick && Date.now() - tick.stamp < 1100 && (tick.direction === "up" ? <TrendingUp className="odds-trend" size={12} /> : <TrendingDown className="odds-trend" size={12} />)}
            </button>;
          })}
        </div>
      </div>
      <span className="more-markets" aria-label={`${market.picks.length} market${market.picks.length === 1 ? "" : "s"} for ${match.home} versus ${match.away}`}><span>+{Math.max(0, 24 - market.picks.length)}</span><ChevronRight size={15} /></span>
    </div>
  </article>;
}

export function VirtualMatchList({ activeSport }: { activeSport: string }) {
  const parentRef = useRef<HTMLDivElement>(null);
  const liveTicks = useLiveOdds();
  const filtered = matches.filter((match) => activeSport === "All sports" || activeSport === "Live" ? activeSport === "All sports" || Boolean(match.live) : match.sport === activeSport);
  const virtualizer = useVirtualizer({ count: filtered.length, getScrollElement: () => parentRef.current, estimateSize: () => 204, overscan: 3 });
  void liveTicks;

  return <div ref={parentRef} className="virtual-feed" aria-label="Sports fixtures">
    {filtered.length ? <div className="virtual-spacer" style={{ height: `${virtualizer.getTotalSize()}px` }}>
      {virtualizer.getVirtualItems().map((row) => <div key={filtered[row.index].id} ref={virtualizer.measureElement} data-index={row.index} className="virtual-row" style={{ transform: `translateY(${row.start}px)` }}><MatchRow match={filtered[row.index]} ticks={liveTicks} /></div>)}
    </div> : <div className="empty-feed"><Radio size={20} /><strong>No matches in this category</strong><span>Choose another sport to keep browsing.</span></div>}
    <div className="feed-footer"><ArrowDownUp size={13} /> Odds refresh automatically · demo feed</div>
  </div>;
}
