"use client";

/** The seat this tab holds, kept in sessionStorage so a refresh can resume the game. */
export type Seat = { code: string; token: string };

const KEY = "sc-seat";
const listeners = new Set<() => void>();
let cache: Seat | null | undefined;

function read(): Seat | null {
  if (cache !== undefined) return cache;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as Seat) : null;
  } catch {
    cache = null;
  }
  return cache;
}

export function getSeat(): Seat | null {
  return typeof window === "undefined" ? null : read();
}

export function getServerSeat(): Seat | null {
  return null;
}

export function setSeat(seat: Seat | null) {
  cache = seat;
  try {
    if (seat) window.sessionStorage.setItem(KEY, JSON.stringify(seat));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    /* storage blocked: the seat lives for this page only */
  }
  listeners.forEach((l) => l());
}

export function subscribeSeat(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
