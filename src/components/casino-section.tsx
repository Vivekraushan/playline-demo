"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { ArrowRight, Flame, Search, Sparkles } from "lucide-react";
import { casinoGames } from "@/lib/mock-data";

const CrashGame = dynamic(() => import("@/components/crash-game"), { ssr: false, loading: () => <div className="crash-loading">Loading fair-play demo…</div> });
const filters = ["All games", "Crash", "Slots", "Table"];

export function CasinoSection() {
  const [filter, setFilter] = useState("All games");
  const [search, setSearch] = useState("");
  const games = useMemo(() => casinoGames.filter((game) => (filter === "All games" || game.category === filter) && game.name.toLowerCase().includes(search.toLowerCase())), [filter, search]);

  return <section className="casino-section" id="casino">
    <div className="section-heading casino-heading"><div><span className="section-kicker"><Sparkles size={13} /> PLAY SOMETHING DIFFERENT</span><h2>Casino <span>& games</span></h2><p>Quick rounds, big atmosphere. Find your next favorite.</p></div><button className="outline-button" onClick={() => { setFilter("All games"); setSearch(""); }}>Explore all games <ArrowRight size={15} /></button></div>
    <div className="casino-toolbar"><div className="casino-filters">{filters.map((item) => <button key={item} className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>{item}</button>)}</div><label className="game-search"><Search size={15} /><input placeholder="Find a game" value={search} onChange={(event) => setSearch(event.target.value)} /></label></div>
    <div className="game-grid">{games.map((game) => {
      const content = <><span className="game-tag"><Flame size={10} /> {game.tag}</span><span className="game-art-symbol">{game.art === "vault" ? "♛" : game.art === "sevens" ? "777" : game.art === "dice" ? "⚄" : game.art === "moon" ? "☾" : game.art === "aviator" ? "✈" : "↗"}</span><strong>{game.name}</strong><span className="game-category">{game.category}</span></>;
      return game.art === "crash"
        ? <button className={`game-card art-${game.art}`} key={game.name} onClick={() => document.getElementById("crash-demo")?.scrollIntoView({ behavior: "smooth", block: "center" })}>{content}</button>
        : <article className={`game-card art-${game.art}`} key={game.name} aria-label={`${game.name}, ${game.category}, demo catalog only`}>{content}</article>;
    })}</div>
    {!games.length && <div className="empty-games">No games match that search.</div>}
    <div className="crash-demo-wrap" id="crash-demo"><div className="crash-intro"><span className="section-kicker">PROVABLY FAIR · BROWSER DEMO</span><h3>Neon Drift <span>Crash</span></h3><p>Every result is derived from a SHA-256 commitment. Verify the round locally — this demo uses no stakes.</p></div><CrashGame /></div>
  </section>;
}
