"use client";

import { useState } from "react";
import { Activity, Flame, Headphones, Home, LayoutGrid, Radio, Shield, Trophy, Wallet } from "lucide-react";
import { Header } from "@/components/header";
import { BetSlip } from "@/components/bet-slip";
import { VirtualMatchList } from "@/components/virtual-match-list";
import { CasinoSection } from "@/components/casino-section";
import { useBetSlip } from "@/store/bet-slip";

const categories = [
  { name: "Football", icon: "⚽", count: "1,248" }, { name: "Cricket", icon: "🏏", count: "86" }, { name: "Tennis", icon: "🎾", count: "342" }, { name: "Basketball", icon: "🏀", count: "205" }, { name: "Esports", icon: "🎮", count: "118" }, { name: "Live Casino", icon: "♠", count: "36" }, { name: "Slots", icon: "🎰", count: "2.4k" }, { name: "Crash Games", icon: "🚀", count: "24" },
];
const mobileNav = [{ label: "Sports", icon: Home }, { label: "Live", icon: Radio }, { label: "Casino", icon: LayoutGrid }, { label: "Bet Slip", icon: Trophy }, { label: "Wallet", icon: Wallet }];

export function AppShell() {
  const [activeSport, setActiveSport] = useState("All sports");
  const setMobileSlipOpen = useBetSlip((state) => state.setMobileSlipOpen);
  const picksCount = useBetSlip((state) => state.picks.length);
  const handleMobileNav = (label: string) => {
    if (label === "Bet Slip") setMobileSlipOpen(true);
    else if (label === "Live") { setActiveSport("Live"); document.getElementById("sports")?.scrollIntoView({ behavior: "smooth" }); }
    else if (label === "Casino") document.getElementById("casino")?.scrollIntoView({ behavior: "smooth" });
    else if (label === "Sports") { setActiveSport("All sports"); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else if (label === "Wallet") document.querySelector<HTMLButtonElement>(".button-deposit")?.click();
  };

  return <main className="app-shell" id="top">
    <Header />
    <div className="page-layout">
      <aside className="left-rail">
        <div className="rail-block"><div className="rail-label">DISCOVER</div><button className="rail-link active" onClick={() => { setActiveSport("All sports"); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Home size={17} /> Overview</button><button className="rail-link" onClick={() => { setActiveSport("Live"); document.getElementById("sports")?.scrollIntoView({ behavior: "smooth" }); }}><Radio size={17} /> Live now <span className="rail-live">LIVE</span></button><button className="rail-link" onClick={() => { setActiveSport("All sports"); document.getElementById("sports")?.scrollIntoView({ behavior: "smooth" }); }}><Trophy size={17} /> Competitions</button><button className="rail-link" onClick={() => document.getElementById("casino")?.scrollIntoView({ behavior: "smooth" })}><LayoutGrid size={17} /> Casino</button></div>
        <div className="rail-block rail-popular"><div className="rail-label">POPULAR SPORTS <button aria-label="Show all sports" onClick={() => { setActiveSport("All sports"); document.getElementById("sports")?.scrollIntoView({ behavior: "smooth" }); }}><Flame size={13} /></button></div>{categories.slice(0, 5).map((category) => <button key={category.name} className={`rail-link ${activeSport === category.name ? "active" : ""}`} onClick={() => { setActiveSport(category.name); document.getElementById("sports")?.scrollIntoView({ behavior: "smooth" }); }}><span className="rail-sport-icon">{category.icon}</span>{category.name}<span className="rail-count">{category.count}</span></button>)}</div>
        <div className="rail-promo"><span className="promo-spark">✦</span><span className="eyebrow">PLAY RESPONSIBLY</span><strong>Keep it fun.<br />Know your limits.</strong><p>This is a demo interface with no real-money play.</p><button onClick={() => document.getElementById("top")?.scrollIntoView({ behavior: "smooth" })}>Return to top <span>↗</span></button></div>
        <div className="rail-bottom"><button onClick={() => document.getElementById("top")?.scrollIntoView({ behavior: "smooth" })}><Headphones size={15} /> Help center</button><button onClick={() => document.getElementById("top")?.scrollIntoView({ behavior: "smooth" })}><Shield size={15} /> Responsible play</button></div>
      </aside>
      <div className="main-column">
        <section className="hero-banner"><div className="hero-copy"><span className="hero-eyebrow"><span className="hero-live-dot" /> THE GAME NEVER STOPS</span><h1>Every moment.<br /><span>Every play.</span></h1><p>Your front row seat to the world of sport.</p><button className="button button-primary hero-cta" onClick={() => document.getElementById("sports")?.scrollIntoView({ behavior: "smooth" })}>Explore live sports <span>→</span></button></div><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><div className="hero-ball">⚽</div><div className="hero-score-card"><span>CHAMPIONS LEAGUE · LIVE</span><strong>RMA <b>2 — 1</b> MCI</strong><small>72:18 <i>● LIVE</i></small></div><div className="hero-pattern">PLAY<br />TO<br />WIN</div></section>
        <div className="quick-stats"><div><span className="stat-icon stat-green"><Activity size={15} /></span><span><b>Live now</b><small>2,481 events</small></span></div><div><span className="stat-icon stat-yellow"><Trophy size={15} /></span><span><b>Top leagues</b><small>Updated daily</small></span></div><div><span className="stat-icon stat-blue"><Radio size={15} /></span><span><b>Live odds</b><small>Instant updates</small></span></div></div>
        <div className="category-strip" aria-label="Sports and games">{categories.map((category) => <button key={category.name} className={activeSport === category.name ? "active" : ""} onClick={() => { if (["Football", "Cricket", "Tennis", "Basketball"].includes(category.name)) setActiveSport(category.name); else if (category.name === "Crash Games" || category.name === "Slots" || category.name === "Live Casino") document.getElementById("casino")?.scrollIntoView({ behavior: "smooth" }); }}><span>{category.icon}</span>{category.name}</button>)}</div>
        <section className="sports-section" id="sports"><div className="section-heading sports-heading"><div><span className="section-kicker"><span className="section-pulse" /> LIVE & UPCOMING</span><h2>Today’s <span>highlights</span></h2></div><button className="view-all-button" onClick={() => setActiveSport("All sports")}>All sports <span>↗</span></button></div><div className="sports-filter-row"><button className={activeSport === "All sports" || activeSport === "Live" ? "active" : ""} onClick={() => setActiveSport("All sports")}>Top events <span>05</span></button><button className={activeSport === "Live" ? "active" : ""} onClick={() => setActiveSport("Live")}>Live now <span className="filter-live-dot" /></button><button onClick={() => setActiveSport("Football")}>Football <ChevronDownIcon /></button><div className="updated-label"><span className="refresh-dot" /> Updated just now</div></div><VirtualMatchList activeSport={activeSport} /></section>
        <CasinoSection />
        <footer className="site-footer"><a className="brand footer-brand" href="#top"><span className="brand-mark">p</span><span>play<span className="brand-accent">line</span></span></a><span>© 2026 Playline Demo · For illustrative purposes only</span><span>18+ where permitted · Play responsibly</span></footer>
      </div>
      <div className="right-rail"><BetSlip /></div>
    </div>
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">{mobileNav.map(({ label, icon: Icon }) => <button key={label} onClick={() => handleMobileNav(label)} className={label === "Sports" ? "active" : ""}><span className="mobile-nav-icon"><Icon size={19} />{label === "Bet Slip" && picksCount > 0 && <i>{picksCount}</i>}</span><span>{label}</span></button>)}</nav>
    <BetSlip mobile />
  </main>;
}

function ChevronDownIcon() { return <span className="tiny-chevron">⌄</span>; }
