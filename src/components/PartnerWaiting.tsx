"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { GameApi } from "@/hooks/use-game";
import { DIFFICULTY_DOTS, DIFFICULTY_LABEL, type Room } from "@/types/game";
import { RoomCode } from "./RoomCode";
import { StarMark } from "./star-mark";

/** What the Stargazer sees while the Star Keeper is drawing. */
export function PartnerWaiting({ game, room }: { game: GameApi; room: Room }) {
  const reduce = useReducedMotion();
  const { difficulty, plotted, written } = room.progress;
  const total = DIFFICULTY_DOTS[difficulty];
  const keeper = room.keeper?.name ?? "Your partner";
  const away = room.keeper && !room.keeper.connected;

  const status =
    plotted < total
      ? `Plotting stars... ${plotted} of ${total}`
      : written < total
        ? `Writing your questions... ${written} of ${total}`
        : "Putting on the finishing touches...";

  return (
    <div className="card mx-auto w-full max-w-[480px] p-8 sm:p-10">
      <h2 className="font-display text-[40px] leading-tight text-ink">
        {keeper} is drawing your sky
      </h2>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        They&rsquo;re hiding a picture in the stars and writing a question for every line. Get ready to prove you
        know them.
      </p>

      <div className="mt-8 flex flex-wrap gap-2.5" aria-hidden>
        {Array.from({ length: total }, (_, i) => {
          const on = i < plotted;
          return (
            <motion.span
              key={`${difficulty}-${i}`}
              initial={false}
              animate={{ opacity: on ? 1 : 0.25, transform: on && !reduce ? "scale(1)" : "scale(0.85)" }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className={on ? "text-gold" : "text-ink"}
            >
              <StarMark size={18} />
            </motion.span>
          );
        })}
      </div>

      <p className="mt-5 text-[16px] text-ink" role="status" aria-live="polite">
        {status}
      </p>
      <p className="mt-1 text-[13px] text-muted">
        {DIFFICULTY_LABEL[difficulty]} sky &middot; {total} stars, {total} questions
      </p>

      {away ? (
        <p className="mt-6 text-[13px] text-coral">{keeper} lost their connection. This picks up when they&rsquo;re back.</p>
      ) : null}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-hair pt-6">
        <div>
          <p className="text-[13px] text-muted">Room</p>
          <RoomCode code={room.code} size="sm" />
        </div>
        <button type="button" onClick={game.leaveRoom} className="text-[13px] text-muted hover:text-ink">
          Leave room
        </button>
      </div>
    </div>
  );
}
