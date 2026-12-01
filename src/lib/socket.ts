"use client";

import { io, type Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents } from "@/types/game";
import { LocalTransport } from "./local-transport";

/** Server events plus the connection lifecycle, as the UI listens to them. */
type ClientEvents = ServerToClientEvents & { connect: () => void; disconnect: () => void };
type Listener = (...args: never[]) => void;

/** How long to wait for the Socket.io server before playing without it. */
const SERVER_TIMEOUT_MS = 1500;

export interface GameSocket {
  /** "server": Socket.io + server.mjs. "local": browser-only fallback. "pending": still deciding. */
  readonly mode: "pending" | "server" | "local";
  readonly id: string | undefined;
  readonly connected: boolean;
  on<E extends keyof ClientEvents>(event: E, listener: ClientEvents[E]): void;
  off<E extends keyof ClientEvents>(event: E, listener: ClientEvents[E]): void;
  emit<E extends keyof ClientToServerEvents>(event: E, ...args: Parameters<ClientToServerEvents[E]>): void;
}

/**
 * Tries the real Socket.io server first. If it can't connect within ~1.5s (or errors
 * straight away, as on Vercel where server.mjs isn't running), it switches to the
 * browser-only LocalTransport. The UI never knows which one it's talking to.
 */
class HybridSocket implements GameSocket {
  mode: GameSocket["mode"] = "pending";
  private real: Socket<ServerToClientEvents, ClientToServerEvents>;
  private local: LocalTransport | null = null;
  private listeners = new Map<string, Set<Listener>>();
  private queue: [string, unknown[]][] = [];
  private timer: ReturnType<typeof setTimeout>;

  constructor() {
    this.real = io({ autoConnect: true });

    this.real.on("connect", () => {
      if (this.mode === "pending") {
        clearTimeout(this.timer);
        this.mode = "server";
        this.flush();
      }
      if (this.mode === "server") this.dispatch("connect");
    });
    this.real.on("disconnect", () => {
      if (this.mode === "server") this.dispatch("disconnect");
    });
    this.real.on("connect_error", () => {
      if (this.mode === "pending") this.goLocal();
    });
    this.real.on("room:update", (room) => {
      if (this.mode === "server") this.dispatch("room:update", room);
    });
    this.real.on("star:ping", (ping) => {
      if (this.mode === "server") this.dispatch("star:ping", ping);
    });

    this.timer = setTimeout(() => {
      if (this.mode === "pending") this.goLocal();
    }, SERVER_TIMEOUT_MS);
  }

  get id() {
    if (this.mode === "server") return this.real.id;
    if (this.mode === "local") return this.local?.id;
    return undefined;
  }

  get connected() {
    if (this.mode === "server") return this.real.connected;
    return this.mode === "local";
  }

  on<E extends keyof ClientEvents>(event: E, listener: ClientEvents[E]) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(listener as Listener);
  }

  off<E extends keyof ClientEvents>(event: E, listener: ClientEvents[E]) {
    this.listeners.get(event)?.delete(listener as Listener);
  }

  emit<E extends keyof ClientToServerEvents>(event: E, ...args: Parameters<ClientToServerEvents[E]>) {
    if (this.mode === "pending") this.queue.push([event, args]);
    else this.send(event, args);
  }

  private send(event: string, args: unknown[]) {
    if (this.mode === "server") {
      (this.real.emit as (e: string, ...a: unknown[]) => void)(event, ...args);
    } else if (this.local) {
      const [payload, ack] = args as [unknown, ((res: unknown) => void) | undefined];
      this.local.emit(event, payload, ack);
    }
  }

  private flush() {
    const queued = this.queue;
    this.queue = [];
    for (const [event, args] of queued) this.send(event, args);
  }

  private goLocal() {
    clearTimeout(this.timer);
    this.real.close();
    this.mode = "local";
    this.local = new LocalTransport((event, ...args) => this.dispatch(event, ...args));
    this.flush();
    this.dispatch("connect");
  }

  private dispatch(event: string, ...args: unknown[]) {
    for (const fn of [...(this.listeners.get(event) ?? [])]) {
      (fn as (...a: unknown[]) => void)(...args);
    }
  }
}

let socket: GameSocket | null = null;

/** One shared connection for the whole app. */
export function getSocket(): GameSocket {
  if (!socket) socket = new HybridSocket();
  return socket;
}
