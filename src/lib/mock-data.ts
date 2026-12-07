export type Market = {
  id: string;
  label: string;
  picks: { id: string; label: string; odds: number }[];
};

export type Match = {
  id: string;
  sport: string;
  league: string;
  startsAt: string;
  home: string;
  away: string;
  homeMark: string;
  awayMark: string;
  live?: { minute: string; home: number; away: number };
  markets: Market[];
};

export const matches: Match[] = [
  {
    id: "m1", sport: "Football", league: "UEFA Champions League", startsAt: "Today, 20:00", home: "Real Madrid", away: "Manchester City", homeMark: "RM", awayMark: "MC",
    markets: [{ id: "winner", label: "Match winner", picks: [{ id: "home", label: "1", odds: 2.14 }, { id: "draw", label: "X", odds: 3.55 }, { id: "away", label: "2", odds: 3.12 }] }],
  },
  {
    id: "m2", sport: "Football", league: "Premier League", startsAt: "Today, 18:30", home: "Arsenal", away: "Liverpool", homeMark: "AR", awayMark: "LI", live: { minute: "67'", home: 1, away: 1 },
    markets: [{ id: "winner", label: "Match winner", picks: [{ id: "home", label: "1", odds: 2.48 }, { id: "draw", label: "X", odds: 2.62 }, { id: "away", label: "2", odds: 3.04 }] }],
  },
  {
    id: "m3", sport: "Tennis", league: "ATP Finals · Semi-final", startsAt: "Today, 19:15", home: "J. Sinner", away: "C. Alcaraz", homeMark: "JS", awayMark: "CA",
    markets: [{ id: "winner", label: "Match winner", picks: [{ id: "home", label: "1", odds: 1.74 }, { id: "away", label: "2", odds: 2.08 }] }],
  },
  {
    id: "m4", sport: "Basketball", league: "NBA · Regular season", startsAt: "Today, 21:00", home: "Boston Celtics", away: "Golden State", homeMark: "BC", awayMark: "GS",
    markets: [{ id: "winner", label: "Moneyline", picks: [{ id: "home", label: "1", odds: 1.68 }, { id: "away", label: "2", odds: 2.21 }] }],
  },
  {
    id: "m5", sport: "Cricket", league: "International T20", startsAt: "Today, 16:00", home: "India", away: "Australia", homeMark: "IN", awayMark: "AU", live: { minute: "14.2 ov", home: 128, away: 2 },
    markets: [{ id: "winner", label: "Match winner", picks: [{ id: "home", label: "1", odds: 1.92 }, { id: "away", label: "2", odds: 1.88 }] }],
  },
];

export const casinoGames = [
  { name: "Neon Drift", category: "Crash", art: "crash", tag: "LIVE DEMO" },
  { name: "Royal Vault", category: "Slots", art: "vault", tag: "POPULAR" },
  { name: "Moonshot", category: "Crash", art: "moon", tag: "NEW" },
  { name: "Lucky Sevens", category: "Slots", art: "sevens", tag: "JACKPOT" },
  { name: "Aviator X", category: "Crash", art: "aviator", tag: "LIVE DEMO" },
  { name: "Golden Dice", category: "Table", art: "dice", tag: "CLASSIC" },
];
