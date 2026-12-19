"use client";

import { Loader2 } from "lucide-react";
import type { GameApi } from "@/hooks/use-game";
import type { Player, Room } from "@/types/game";
import { RoomCode } from "./RoomCode";

/** Before setup: the Star Keeper shares the code and waits for a partner. */
export function RoomLobby({ game, room }: { game: GameApi; room: Room }) {
  const isKeeper = game.role === "keeper";
  const ready = Boolean(room.gazer?.connected);

  return (
    <div className="card mx-auto w-full max-w-[480px] p-8 sm:p-10">
      <h2 className="font-display text-[40px] leading-tight tracking-[-0.01em] text-ink">
        {isKeeper ? "Your sky is ready" : "You're in"}
      </h2>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        {isKeeper
          ? "Send this code or link to the person you're playing with."
          : `${room.keeper?.name ?? "Your partner"} will open the studio and start drawing.`}
      </p>

      <div className="mt-8">
        <RoomCode code={room.code} withLink />
      </div>

      <ul className="mt-8 space-y-3">
        <PlayerLine player={room.keeper} fallback="Star Keeper" note="draws the picture" />
        <PlayerLine player={room.gazer} fallback="Waiting for your partner" note="guesses the picture" />
      </ul>

      {isKeeper ? (
        <>
          <button
            type="button"
            onClick={game.startSetup}
            disabled={!ready || game.pending === "start"}
            className="btn-gold press mt-10 w-full"
          >
            {game.pending === "start" ? <Loader2 size={18} strokeWidth={1.5} className="animate-spin" /> : null}
            Open the Constellation Studio
          </button>
          <p className="mt-3 text-center text-[13px] text-muted" role="status">
            {game.error ? (
              <span className="text-coral">{game.error}</span>
            ) : ready ? (
              `${room.gazer?.name} is here.`
            ) : (
              "The studio opens once your partner joins."
            )}
          </p>
        </>
      ) : null}

      <button type="button" onClick={game.leaveRoom} className="mt-6 w-full text-center text-[13px] text-muted hover:text-ink">
        Leave room
      </button>
    </div>
  );
}

function PlayerLine({ player, fallback, note }: { player: Player | null; fallback: string; note: string }) {
  const state = !player ? "waiting" : player.connected ? "here" : "away";
  return (
    <li className="flex items-center gap-3">
      <span
        aria-hidden
        className={`size-2 rounded-full ${
          state === "here" ? "bg-gold" : state === "away" ? "bg-coral" : "breathe bg-muted"
        }`}
      />
      <span className={`text-[15px] ${player ? "text-ink" : "text-muted"}`}>{player?.name ?? fallback}</span>
      <span className="text-[13px] text-muted">{player ? note : ""}</span>
      <span className="sr-only">{state === "here" ? "connected" : state === "away" ? "disconnected" : "not joined yet"}</span>
    </li>
  );
}
