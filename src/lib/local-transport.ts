"use client";

/**
 * Browser-only stand-in for the Socket.io server, used when server.mjs isn't reachable
 * (for example on Vercel, where there's no long-running Node process).
 *
 * It runs the exact same rules (src/lib/engine.mjs) against rooms stored in localStorage,
 * and tells other tabs about changes over BroadcastChannel (or `storage` events where
 * BroadcastChannel is missing). Two tabs in the same browser can play each other, and
 * Same-Device Mode needs nothing else at all. Players on different devices can't meet
 * here; that still needs the real server.
 */

import type { PlayerRole, Room, StarPing } from "@/types/game";
import { createEngine, roleOf, viewFor } from "./engine.mjs";

type Tokens = { keeper: string | null; gazer: string | null };
type Outcome = {
  ack?: { ok: true; data: unknown } | { ok: false; error: string };
  broadcast?: Room;
  ping?: { to: string; payload: StarPing };
  joined?: string;
  left?: string;
};
/** A stored value with a revision number, so every tab can tell which copy is newest. */
type Entry = { rev: number; value: unknown };
type BusMessage =
  | { type: "kv"; key: string; entry: Entry }
  | { type: "room"; code: string }
  | { type: "ping"; to: string; payload: StarPing };
export type Dispatch = (event: string, ...args: unknown[]) => void;

const CHANNEL = "star-crossed";
const BUS_KEY = "sc-bus";
const ROOM_PREFIX = "sc-room:";
const TOKEN_PREFIX = "sc-tokens:";
const STALE_MS = 24 * 60 * 60 * 1000;

const randomId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().replace(/-/g, "")
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

/*
 * Storage.
 * localStorage is shared by every tab, but Chrome syncs a write to other tabs asynchronously,
 * so a tab can get a BroadcastChannel message before it can read the data that message is about.
 * Every write is therefore also sent over the bus with a revision number, each tab keeps the
 * newest copy it has seen in memory, and reads take whichever copy (memory or localStorage) is newer.
 */
const memory = new Map<string, Entry>();
let post: ((msg: BusMessage) => void) | null = null;

function readStored(key: string): Entry | undefined {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Entry;
    return typeof parsed?.rev === "number" ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function readEntry(key: string): Entry | undefined {
  const stored = readStored(key);
  const cached = memory.get(key);
  if (!stored) return cached;
  if (!cached) return stored;
  return stored.rev >= cached.rev ? stored : cached;
}

function read<T>(key: string): T | undefined {
  const value = readEntry(key)?.value;
  return value === null || value === undefined ? undefined : (value as T);
}

function writeEntry(key: string, value: unknown) {
  const entry: Entry = { rev: (readEntry(key)?.rev ?? 0) + 1, value };
  memory.set(key, entry);
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    /* storage full or blocked: memory and the bus still carry it */
  }
  post?.({ type: "kv", key, entry });
}

/** Accept a copy from another tab if it's newer than what this tab has. */
function acceptEntry(key: string, entry: Entry) {
  const current = readEntry(key);
  if (!current || entry.rev > current.rev) memory.set(key, entry);
}

/** Rooms live in localStorage (plus the in-memory cache above) so every tab sees the same state. */
const store = {
  get: (code: string) => read<Room>(ROOM_PREFIX + code),
  has: (code: string) => read<Room>(ROOM_PREFIX + code) !== undefined,
  save: (room: Room) => writeEntry(ROOM_PREFIX + room.code, room),
  remove: (code: string) => {
    writeEntry(ROOM_PREFIX + code, null);
    writeEntry(TOKEN_PREFIX + code, null);
  },
  getTokens: (code: string) => read<Tokens>(TOKEN_PREFIX + code),
  saveTokens: (code: string, tokens: Tokens) => writeEntry(TOKEN_PREFIX + code, tokens),
};

const engine = createEngine(store, { newToken: randomId });

/** Drop rooms nobody has touched for a day, so localStorage doesn't grow forever. */
function pruneStaleRooms() {
  try {
    const now = Date.now();
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const key = window.localStorage.key(i);
      if (!key?.startsWith(ROOM_PREFIX)) continue;
      const room = read<Room>(key);
      if (!room) {
        window.localStorage.removeItem(key);
      } else if (now - room.createdAt > STALE_MS) {
        store.remove(key.slice(ROOM_PREFIX.length));
      }
    }
  } catch {
    /* ignore */
  }
}

const HANDLERS: Record<string, (id: string, payload: unknown) => Outcome> = {
  "create-room": engine.createRoom,
  "join-room": engine.joinRoom,
  resume: engine.resume,
  "leave-room": engine.leaveRoom,
  "start-setup": engine.startSetup,
  "setup-progress": engine.setupProgress,
  "submit-constellation": engine.submitConstellation,
  guess: engine.guess,
  "ping-star": engine.pingStar,
  "play-again": engine.playAgain,
};

export class LocalTransport {
  readonly id = `local-${randomId()}`;
  private seats = new Set<string>();
  private channel: BroadcastChannel | null = null;
  private readonly dispatch: Dispatch;

  constructor(dispatch: Dispatch) {
    this.dispatch = dispatch;
    post = (msg) => this.post(msg);
    pruneStaleRooms();

    if (typeof BroadcastChannel !== "undefined") {
      this.channel = new BroadcastChannel(CHANNEL);
      this.channel.onmessage = (e: MessageEvent<BusMessage>) => this.receive(e.data);
    }
    // Fallback bus: other tabs see localStorage writes as `storage` events.
    window.addEventListener("storage", (e) => {
      if (this.channel || e.key !== BUS_KEY || !e.newValue) return;
      try {
        this.receive((JSON.parse(e.newValue) as { msg: BusMessage }).msg);
      } catch {
        /* ignore malformed */
      }
    });

    // Closing or reloading the tab frees its seats, like a socket disconnect would.
    window.addEventListener("pagehide", () => {
      for (const code of this.seats) this.apply(engine.disconnect(this.id, code) as Outcome, undefined, true);
    });
  }

  emit(event: string, payload: unknown, ack?: (res: unknown) => void) {
    const handler = HANDLERS[event];
    if (!handler) return;
    let outcome: Outcome;
    try {
      outcome = handler(this.id, payload);
    } catch {
      outcome = { ack: { ok: false, error: "Something went wrong. Try again." } };
    }
    // Rooms only exist in this browser here, so say so when a code isn't found.
    if (event === "join-room" && outcome.ack && !outcome.ack.ok && outcome.ack.error.startsWith("There's no room")) {
      outcome.ack = {
        ok: false,
        error: `${outcome.ack.error} Without the game server, rooms only connect tabs in this same browser.`,
      };
    }
    this.apply(outcome, ack);
  }

  private apply(outcome: Outcome, ack?: (res: unknown) => void, sync = false) {
    if (outcome.joined) this.seats.add(outcome.joined);
    if (outcome.left) this.seats.delete(outcome.left);
    if (outcome.broadcast) this.post({ type: "room", code: outcome.broadcast.code });
    if (outcome.ping) this.post({ type: "ping", to: outcome.ping.to, payload: outcome.ping.payload });

    const deliver = () => {
      // Same order as the server: answer the caller first, then push the room update.
      if (outcome.ack && ack) ack(outcome.ack);
      if (outcome.broadcast) this.deliverRoom(outcome.broadcast.code);
    };
    // Acks are async over a real socket; keep that timing so the UI behaves identically.
    if (sync) deliver();
    else setTimeout(deliver, 0);
  }

  private post(msg: BusMessage) {
    if (this.channel) {
      this.channel.postMessage(msg);
    } else {
      try {
        window.localStorage.setItem(BUS_KEY, JSON.stringify({ msg, nonce: randomId() }));
      } catch {
        /* no way to reach other tabs; this tab still works on its own */
      }
    }
  }

  private receive(msg: BusMessage) {
    if (msg.type === "kv") acceptEntry(msg.key, msg.entry);
    else if (msg.type === "room") this.deliverRoom(msg.code);
    else if (msg.type === "ping" && msg.to === this.id) this.dispatch("star:ping", msg.payload);
  }

  /** Push the latest room to this tab's UI, filtered for this tab's seat. */
  private deliverRoom(code: string) {
    const room = store.get(code);
    if (!room) return;
    const role = roleOf(room, this.id) as PlayerRole | null;
    if (!role) return;
    this.seats.add(code);
    this.dispatch("room:update", viewFor(room, role));
  }
}
