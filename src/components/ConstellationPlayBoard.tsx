"use client";

import { AnimatePresence, motion, useAnimate, useReducedMotion } from "framer-motion";
import { Check, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameApi } from "@/hooks/use-game";
import { playPing } from "@/lib/sound";
import { getSocket } from "@/lib/socket";
import type { Room } from "@/types/game";
import { SkyCanvas, type Ping } from "./SkyCanvas";

const EASE = [0.22, 1, 0.36, 1] as const;
const LETTERS = ["A", "B", "C", "D"];

export function ConstellationPlayBoard({
  game,
  room,
  guesser,
}: {
  game: GameApi;
  room: Room;
  /** True for the Stargazer, and for Same-Device play. */
  guesser: boolean;
}) {
  const reduce = useReducedMotion();
  const [pings, setPings] = useState<Ping[]>([]);
  const pingKey = useRef(0);

  const addPing = useCallback((starId: number, from: Ping["from"]) => {
    const key = ++pingKey.current;
    setPings((p) => [...p, { key, starId, from }]);
    setTimeout(() => setPings((p) => p.filter((x) => x.key !== key)), 1300);
  }, []);

  // Stars your partner taps ripple on your screen.
  useEffect(() => {
    const socket = getSocket();
    const onPing = ({ starId }: { starId: number }) => {
      addPing(starId, "partner");
      playPing();
    };
    socket.on("star:ping", onPing);
    return () => {
      socket.off("star:ping", onPing);
    };
  }, [addPing]);

  const tapStar = (id: number) => {
    addPing(id, "me");
    playPing();
    game.pingStar(id);
  };

  const n = room.questions.length;
  const index = Math.min(room.connected, n - 1);
  const question = room.questions[index];
  const result = room.results[index];
  const keeper = room.keeper?.name ?? "Star Keeper";
  const gazer = room.gazer?.name ?? "Stargazer";
  const partnerAway = room.sameDevice
    ? false
    : guesser
      ? !room.keeper?.connected
      : !room.gazer?.connected;
  const last = room.lastGuess;

  return (
    <div className="mx-auto w-full max-w-[1080px]">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-[34px] leading-tight text-ink sm:text-[40px]">
            {guesser ? `${keeper}'s sky` : `${gazer} is guessing`}
          </h2>
          <p className="mt-1 text-[15px] text-muted">
            {guesser
              ? "Every right answer draws the next line. Tap a star to point it out."
              : "Watch your picture appear as they answer. Tap a star to point it out."}
          </p>
        </div>
        <div className="relative text-right">
          <p className="text-[13px] text-muted">
            Score
            {room.streak >= 2 ? (
              <span className="ml-2 text-gold">
                streak <span className="font-mono tabular-nums">{room.streak}</span>
              </span>
            ) : null}
          </p>
          <p className="font-mono text-[36px] leading-none font-medium text-ink tabular-nums">{room.score}</p>
          <AnimatePresence>
            {last?.correct ? (
              <motion.span
                key={last.seq}
                className="pointer-events-none absolute right-full bottom-1 mr-3 font-mono text-[17px] text-gold tabular-nums"
                initial={{ opacity: 0, transform: "translateY(6px)" }}
                animate={{ opacity: [0, 1, 1, 0], transform: reduce ? "translateY(0px)" : "translateY(-22px)" }}
                transition={{ duration: 1.4, ease: EASE, times: [0, 0.15, 0.7, 1] }}
              >
                +{last.points}
              </motion.span>
            ) : null}
          </AnimatePresence>
        </div>
      </header>

      {partnerAway ? (
        <p className="mb-4 rounded-2xl border border-coral/30 px-4 py-3 text-[14px] text-coral" role="status">
          {guesser ? keeper : gazer} lost their connection. The game picks up as soon as they&rsquo;re back.
        </p>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_440px]">
        <section className="card p-6 sm:p-8">
          <div className="mx-auto max-w-[520px]">
            <SkyCanvas
              dots={room.dots}
              mode="play"
              connected={room.connected}
              onStarTap={tapStar}
              pings={pings}
              label={`${n} stars, ${room.connected} of ${n} lines drawn.`}
            />
          </div>
          <p className="mt-4 text-center text-[13px] text-muted">
            <span className="font-mono text-ink tabular-nums">{room.connected}</span> of{" "}
            <span className="font-mono tabular-nums">{n}</span> lines drawn
          </p>
        </section>

        {guesser ? (
          <GuessCard key={index} game={game} room={room} index={index} />
        ) : (
          <section className="card p-8" aria-live="polite">
            <p className="text-[14px] text-muted">
              Question <span className="font-mono tabular-nums">{index + 1}</span> of{" "}
              <span className="font-mono tabular-nums">{n}</span>
            </p>
            <h3 className="mt-3 font-display text-[30px] leading-tight text-ink">{question.prompt}</h3>
            <ul className="mt-6 space-y-2">
              {question.options.map((opt, i) => {
                const truth = i === question.correctIndex;
                const missed = result?.misses.includes(i);
                return (
                  <li
                    key={i}
                    className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-[15px] ${
                      truth ? "border-gold/40 text-ink" : missed ? "border-coral/30 text-muted" : "border-hair text-muted"
                    }`}
                  >
                    <span className="w-4 font-mono text-[13px] tabular-nums">{LETTERS[i]}</span>
                    <span className={`flex-1 ${missed ? "line-through decoration-coral/60" : ""}`}>{opt}</span>
                    {truth ? <span className="text-[12px] text-gold">true answer</span> : null}
                    {missed ? <X size={14} strokeWidth={1.5} className="text-coral" aria-label="tried" /> : null}
                  </li>
                );
              })}
            </ul>
            <p className="mt-6 flex items-center gap-2 text-[14px] text-muted" role="status">
              {last && last.questionIndex === index && !last.correct ? (
                <>
                  <span className="size-2 rounded-full bg-coral" aria-hidden />
                  {gazer} chose {LETTERS[last.choice]}. Not quite.
                </>
              ) : last && last.correct && last.questionIndex === index - 1 ? (
                <>
                  <span className="size-2 rounded-full bg-gold" aria-hidden />
                  Got the last one{room.results[index - 1]?.firstTry ? " on the first try" : ""}. +{last.points}
                </>
              ) : (
                <>
                  <span className="breathe size-2 rounded-full bg-peri" aria-hidden />
                  {gazer} is thinking...
                </>
              )}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}

function GuessCard({ game, room, index }: { game: GameApi; room: Room; index: number }) {
  const [scope, animate] = useAnimate();
  const reduce = useReducedMotion();
  const [busy, setBusy] = useState(false);
  const [right, setRight] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const n = room.questions.length;
  const question = room.questions[index];
  const misses = useMemo(() => room.results[index]?.misses ?? [], [room.results, index]);

  const choose = useCallback(
    async (choice: number) => {
      if (busy || right !== null || misses.includes(choice)) return;
      setBusy(true);
      const res = await game.guess(index, choice);
      setBusy(false);
      if (!res) return;
      if (res.correct) {
        setRight(choice);
        setNote(null);
      } else {
        setNote("Not quite. Try another.");
        if (!reduce && scope.current) {
          animate(scope.current, { x: [0, -10, 10, -6, 6, -2, 0] }, { duration: 0.42, ease: "easeOut" });
        }
      }
    },
    [busy, right, misses, game, index, reduce, animate, scope],
  );

  // Keys 1-4 answer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      const k = Number(e.key);
      if (k >= 1 && k <= 4) {
        e.preventDefault();
        void choose(k - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choose]);

  return (
    <motion.section
      className="card p-8"
      initial={reduce ? { opacity: 0 } : { opacity: 0, transform: "translateY(8px)" }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, transform: "translateY(0px)" }}
      transition={{ duration: 0.35, ease: EASE }}
    >
      <div ref={scope}>
      <p className="text-[14px] text-peri">
        Question <span className="font-mono tabular-nums">{index + 1}</span> of{" "}
        <span className="font-mono tabular-nums">{n}</span>
      </p>
      <h3 className="mt-3 font-display text-[30px] leading-tight text-ink">{question.prompt}</h3>

      <div className="mt-6 space-y-2" role="group" aria-label="Answers">
        {question.options.map((opt, i) => {
          const missed = misses.includes(i);
          const isRight = right === i;
          return (
            <button
              key={i}
              type="button"
              onClick={() => void choose(i)}
              disabled={busy || missed || right !== null}
              aria-keyshortcuts={String(i + 1)}
              className={`press flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left text-[15px] ${
                isRight
                  ? "border-gold bg-gold/10 text-ink"
                  : missed
                    ? "cursor-not-allowed border-coral/30 text-muted"
                    : "border-hair-strong text-ink hover:border-peri/60 hover:bg-peri/5"
              }`}
            >
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-[12px] tabular-nums ${
                  isRight ? "border-gold text-gold" : missed ? "border-coral/40 text-coral" : "border-hair-strong text-muted"
                }`}
              >
                {isRight ? <Check size={13} strokeWidth={2} /> : missed ? <X size={13} strokeWidth={1.5} /> : i + 1}
              </span>
              <span className={`flex-1 ${missed ? "line-through decoration-coral/50" : ""}`}>{opt}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-5 min-h-5 text-[14px]" role="status" aria-live="polite">
        {right !== null ? (
          <span className="text-gold">Yes. The next star is waiting.</span>
        ) : note ? (
          <span className="text-coral">{note}</span>
        ) : (
          <span className="text-muted">Press 1 to 4, or tap an answer.</span>
        )}
      </p>
      </div>
    </motion.section>
  );
}
