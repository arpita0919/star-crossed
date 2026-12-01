// Custom Node server: Next.js + Socket.io on a single port.
// The game rules live in src/lib/engine.mjs, shared with the browser-only fallback
// that takes over when this server isn't running (for example on Vercel).
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import { createEngine, viewFor } from "./src/lib/engine.mjs";

const dev = process.env.NODE_ENV !== "production";
const hostname = "localhost";
const port = Number(process.env.PORT) || 3000;

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

/** @typedef {import('./src/types/game').Room} Room */

/** In-memory room store, keyed by 4-letter code. @type {Map<string, Room>} */
const rooms = new Map();
/** Seat tokens, never sent to the other player. @type {Map<string, {keeper: string|null, gazer: string|null}>} */
const tokens = new Map();

const EMPTY_ROOM_TTL_MS = 30 * 60 * 1000;

const engine = createEngine(
  {
    get: (code) => rooms.get(code),
    has: (code) => rooms.has(code),
    save: (room) => rooms.set(room.code, room),
    remove: (code) => {
      rooms.delete(code);
      tokens.delete(code);
    },
    getTokens: (code) => tokens.get(code),
    saveTokens: (code, t) => tokens.set(code, t),
  },
  { newToken: () => randomBytes(16).toString("hex") },
);

app.prepare().then(() => {
  const httpServer = createServer((req, res) => handle(req, res));
  const io = new Server(httpServer);

  function broadcast(room) {
    if (room.keeper) io.to(room.keeper.id).emit("room:update", viewFor(room, "keeper"));
    if (room.gazer && room.gazer.id !== room.keeper?.id) {
      io.to(room.gazer.id).emit("room:update", viewFor(room, "gazer"));
    }
  }

  function scheduleCleanup(code) {
    setTimeout(() => {
      const room = rooms.get(code);
      if (room && !room.keeper?.connected && !room.gazer?.connected) {
        rooms.delete(code);
        tokens.delete(code);
      }
    }, EMPTY_ROOM_TTL_MS).unref();
  }

  io.on("connection", (socket) => {
    /** Room codes this socket holds a seat in. */
    const seats = new Set();

    /** Carry out what the engine decided, in order. */
    function apply(outcome, ack) {
      if (outcome.joined) {
        socket.join(outcome.joined);
        seats.add(outcome.joined);
      }
      if (outcome.left) {
        socket.leave(outcome.left);
        seats.delete(outcome.left);
      }
      if (outcome.ack && typeof ack === "function") ack(outcome.ack);
      if (outcome.broadcast) broadcast(outcome.broadcast);
      if (outcome.ping) io.to(outcome.ping.to).emit("star:ping", outcome.ping.payload);
      if (outcome.cleanup) scheduleCleanup(outcome.cleanup);
    }

    const on = (event, handler) =>
      socket.on(event, (payload, ack) => {
        try {
          apply(handler(socket.id, payload), ack);
        } catch (err) {
          console.error(err);
          if (typeof ack === "function") ack({ ok: false, error: "Something went wrong. Try again." });
        }
      });

    on("create-room", engine.createRoom);
    on("join-room", engine.joinRoom);
    on("resume", engine.resume);
    on("leave-room", engine.leaveRoom);
    on("start-setup", engine.startSetup);
    on("setup-progress", engine.setupProgress);
    on("submit-constellation", engine.submitConstellation);
    on("guess", engine.guess);
    on("ping-star", engine.pingStar);
    on("play-again", engine.playAgain);

    socket.on("disconnect", () => {
      for (const code of seats) apply(engine.disconnect(socket.id, code));
      seats.clear();
    });
  });

  httpServer
    .once("error", (err) => {
      console.error(err);
      process.exit(1);
    })
    .listen(port, () => {
      console.log(`> Star Crossed ready on http://${hostname}:${port}`);
    });
});
