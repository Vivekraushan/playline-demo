"use client";

import { useEffect, useState } from "react";
import { Bell, ChevronDown, CircleHelp, Globe2, Menu, Plus, Search, ShieldCheck, X } from "lucide-react";
import { useBetSlip, type OddsFormat } from "@/store/bet-slip";
import { money } from "@/lib/utils";
import { matches } from "@/lib/mock-data";

export function Header() {
  const [dialog, setDialog] = useState<"login" | "register" | "wallet" | "search" | "notifications" | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const balance = useBetSlip((state) => state.balance);
  const oddsFormat = useBetSlip((state) => state.oddsFormat);
  const setOddsFormat = useBetSlip((state) => state.setOddsFormat);
  const formats: { value: OddsFormat; label: string }[] = [
    { value: "decimal", label: "Decimal" },
    { value: "fractional", label: "Fractional" },
    { value: "american", label: "American" },
  ];
  useEffect(() => {
    if (!dialog) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDialog(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [dialog]);
  const searchResults = matches.filter((match) =>
    `${match.home} ${match.away} ${match.league} ${match.sport}`.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <>
      <header className="topbar">
        <button className="icon-button menu-button" aria-label="Open menu" onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
        <a className="brand" href="#top" aria-label="Playline home"><span className="brand-mark">p</span><span>play<span className="brand-accent">line</span></span></a>
        <nav className={`primary-links ${menuOpen ? "is-open" : ""}`} aria-label="Main navigation">
          <a className="active" href="#sports">Sports</a><a href="#live">Live</a><a href="#casino">Casino</a>
        </nav>
        <div className="header-actions">
          <label className="odds-select" aria-label="Odds format"><Globe2 size={15} /><select value={oddsFormat} onChange={(event) => setOddsFormat(event.target.value as OddsFormat)}>{formats.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><ChevronDown size={13} /></label>
          <button className="icon-button search-button" aria-label="Search fixtures" onClick={() => setDialog("search")}><Search size={18} /></button>
          <button className="icon-button notification-button" aria-label="Notifications" onClick={() => setDialog("notifications")}><Bell size={17} /></button>
          <div className="balance-block"><span className="balance-label">DEMO BALANCE</span><strong>{money(balance)}</strong></div>
          <button className="button button-deposit" onClick={() => setDialog("wallet")}><Plus size={16} /> Wallet</button>
          <button className="button button-quiet login-button" onClick={() => setDialog("login")}>Log in</button>
          <button className="button button-primary register-button" onClick={() => setDialog("register")}>Join now</button>
        </div>
      </header>
      {dialog && <div className="modal-backdrop" onClick={() => setDialog(null)} role="presentation">
        <section className="dialog-card" role="dialog" aria-modal="true" aria-labelledby="dialog-title" onClick={(event) => event.stopPropagation()}>
          <button className="dialog-close icon-button" aria-label="Close dialog" onClick={() => setDialog(null)}><X size={18} /></button>
          {dialog === "wallet" ? <>
            <div className="dialog-icon"><ShieldCheck size={20} /></div><p className="eyebrow">PLAYLINE WALLET</p><h2 id="dialog-title">Demo wallet</h2>
            <p className="dialog-copy">This interactive preview uses a DEMO balance only. Fiat deposits, crypto conversion, blockchain deposits, and fiat/crypto withdrawals remain disabled pending legal, provider, custody, and KYC/AML approvals.</p>
            <div className="wallet-demo-balance"><span>Available demo balance</span><strong>{money(balance)}</strong></div>
            <button className="button button-primary button-wide" onClick={() => setDialog(null)}>Got it</button>
          </> : dialog === "search" ? <>
            <div className="dialog-icon"><Search size={20} /></div><p className="eyebrow">FIXTURE SEARCH</p><h2 id="dialog-title">Search demo fixtures</h2>
            <label className="form-label">Team, league, or sport
              <input type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Try football or Arsenal" autoFocus />
            </label>
            <div className="search-results" aria-live="polite">
              {searchResults.map((match) => <button key={match.id} className="search-result" onClick={() => {
                setDialog(null);
                document.getElementById("sports")?.scrollIntoView({ behavior: "smooth" });
              }}><strong>{match.home} v {match.away}</strong><span>{match.league}</span></button>)}
              {!searchResults.length && <p className="dialog-copy">No demo fixtures match your search.</p>}
            </div>
          </> : dialog === "notifications" ? <>
            <div className="dialog-icon"><Bell size={20} /></div><p className="eyebrow">NOTIFICATIONS</p><h2 id="dialog-title">No notifications</h2>
            <p className="dialog-copy">Demo account notifications are unavailable until account services are enabled.</p>
            <button className="button button-primary button-wide" onClick={() => setDialog(null)}>Close</button>
          </> : <>
            <div className="dialog-icon"><span className="brand-mark">p</span></div><p className="eyebrow">WELCOME TO PLAYLINE</p><h2 id="dialog-title">{dialog === "login" ? "Good to see you" : "Create your account"}</h2>
            <p className="dialog-copy">Account access is not enabled in this demo.</p>
            <label className="form-label">Email address<input type="email" placeholder="you@example.com" disabled /></label>
            <label className="form-label">Password<input type="password" placeholder="••••••••" disabled /></label>
            <button className="button button-primary button-wide" disabled>{dialog === "login" ? "Log in" : "Create account"}</button>
            <p className="fine-print"><CircleHelp size={13} /> Demo only · no accounts or real-money play</p>
          </>}
        </section>
      </div>}
    </>
  );
}
