import { createServer } from "node:http";
import { Server } from "socket.io";
import { matches } from "../src/lib/mock-data";

const port = Number(process.env.ODDS_PORT ?? 4001);
const httpServer = createServer();
const io = new Server(httpServer, {
  cors: { origin: (process.env.ODDS_ALLOWED_ORIGIN ?? "http://localhost:3000").split(",").map((origin) => origin.trim()), methods: ["GET"] },
  transports: ["websocket"],
  maxHttpBufferSize: 4_096,
  pingInterval: 25_000,
  pingTimeout: 20_000,
});

io.on("connection", (socket) => {
  socket.emit("odds:status", { connected: true, mode: "simulated" });
});

const timer = setInterval(() => {
  const match = matches[Math.floor(Math.random() * matches.length)];
  const market = match.markets[0];
  const pick = market.picks[Math.floor(Math.random() * market.picks.length)];
  const key = `${match.id}:${market.id}:${pick.id}`;
  const odds = Number(Math.max(1.05, pick.odds + (Math.random() - 0.49) * 0.06).toFixed(2));
  io.emit("odds:update", { key, odds, updatedAt: new Date().toISOString() });
}, 2400);

httpServer.listen(port, () => console.info(`Demo odds publisher listening on :${port}`));

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    clearInterval(timer);
    io.close(() => process.exit(0));
  });
}
