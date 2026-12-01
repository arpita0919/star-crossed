"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useGame } from "@/hooks/use-game";
import { playFanfare, playPluck, playThud, unlockAudio } from "@/lib/sound";
import type { Room } from "@/types/game";
import { ConstellationPlayBoard } from "./ConstellationPlayBoard";
import { ConstellationReveal } from "./ConstellationReveal";
import { ConstellationStudio } from "./ConstellationStudio";
import { FrontPage } from "./FrontPage";
import { PartnerWaiting } from "./PartnerWaiting";
import { RoomLobby } from "./RoomLobby";
import { SoundToggle } from "./SoundToggle";
import { StarIntro } from "./StarIntro";
import { StarMark } from "./star-mark";

const EASE = [0.22, 1, 0.36, 1] as const;
/** Lets the final line finish drawing before the reveal takes over. */
const REVEAL_DELAY_MS = 900;

const roundKey = (room: Room) => `${room.code}-${room.round}`;

export function Game() {
  const game = useGame();
  const { room, role } = game;
  const reduce = useReducedMotion();

  const [revealed, setRevealed] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [handedOff, setHandedOff] = useState<string | null>(null);
  const [revealReady, setRevealReady] = useState<string | null>(null);

  // Any gesture unlocks audio (browser autoplay rules).
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // Sound cues from shared room state, so both players hear the same moments.
  const prev = useRef<{ key: string; connected: number; seq: number; phase: string } | null>(null);
  useEffect(() => {
    if (!room) {
      prev.current = null;
      return;
    }
    const key = roundKey(room);
    const now = { key, connected: room.connected, seq: room.lastGuess?.seq ?? 0, phase: room.phase };
    const before = prev.current;
    prev.current = now;

    let timer: ReturnType<typeof setTimeout> | undefined;
    if (before && before.key === key) {
      if (now.connected > before.connected) playPluck(now.connected);
      if (now.seq > before.seq && room.lastGuess && !room.lastGuess.correct) playThud();
    }
    if (room.phase === "reveal") {
      const justWon = before?.key === key && before.phase === "playing";
      timer = setTimeout(
        () => {
          if (justWon) playFanfare();
          setRevealReady(key);
        },
        justWon ? REVEAL_DELAY_MS : 0,
      );
    }
    return () => clearTimeout(timer);
  }, [room]);

  const screen = (() => {
    if (game.resuming) return { id: "resuming", node: <Resuming /> };
    if (!room || !role) return { id: "front", node: <FrontPage game={game} /> };
    const key = roundKey(room);
    switch (room.phase) {
      case "lobby":
        return { id: "lobby", node: <RoomLobby game={game} room={room} /> };
      case "setup":
        return role === "keeper"
          ? { id: `studio-${key}`, node: <ConstellationStudio game={game} room={room} /> }
          : { id: `waiting-${key}`, node: <PartnerWaiting game={game} room={room} /> };
      case "playing":
        if (room.sameDevice && handedOff !== key) {
          return {
            id: `handoff-${key}`,
            node: <Handoff room={room} onReady={() => setHandedOff(key)} />,
          };
        }
        return {
          id: `play-${key}`,
          node: (
            <ConstellationPlayBoard game={game} room={room} guesser={room.sameDevice || role === "gazer"} />
          ),
        };
      case "reveal":
        return revealReady === key
          ? { id: `reveal-${key}`, node: <ConstellationReveal game={game} room={room} /> }
          : {
              id: `play-${key}`,
              node: (
                <ConstellationPlayBoard game={game} room={room} guesser={room.sameDevice || role === "gazer"} />
              ),
            };
    }
  })();

  const enter = reduce ? { opacity: 0 } : { opacity: 0, transform: "translateY(10px)" };
  const shown = reduce ? { opacity: 1 } : { opacity: 1, transform: "translateY(0px)" };

  return (
    <>
      {!introDone ? <StarIntro onReveal={() => setRevealed(true)} onDone={() => setIntroDone(true)} /> : null}

      <header className="fixed inset-x-0 top-0 z-20 flex items-center justify-between px-4 py-4 sm:px-6">
        {room ? (
          <div className="flex items-center gap-2.5">
            <StarMark size={16} className="text-gold" />
            <span className="font-display text-[20px] text-ink">Star Crossed</span>
            <span className="ml-1 rounded-full border border-hair px-2.5 py-0.5 font-mono text-[12px] tracking-[0.12em] text-muted tabular-nums">
              {room.code}
            </span>
          </div>
        ) : (
          <span />
        )}
        <SoundToggle />
      </header>

      <motion.main
        className="flex min-h-screen flex-col items-center justify-center px-4 pt-24 pb-12 sm:px-6"
        initial={reduce ? { opacity: 0 } : { opacity: 0, transform: "scale(0.96)" }}
        animate={revealed ? { opacity: 1, transform: "scale(1)" } : undefined}
        transition={{ duration: 0.85, ease: EASE }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={screen.id}
            className="w-full"
            initial={enter}
            animate={shown}
            exit={{ opacity: 0, transition: { duration: 0.18 } }}
            transition={{ duration: 0.45, ease: EASE }}
          >
            {screen.node}
          </motion.div>
        </AnimatePresence>
      </motion.main>
    </>
  );
}

function Resuming() {
  return (
    <p className="text-center text-[15px] text-muted" role="status">
      Finding your sky...
    </p>
  );
}

function Handoff({ room, onReady }: { room: Room; onReady: () => void }) {
  const gazer = room.gazer?.name ?? "your partner";
  const keeper = room.keeper?.name ?? "your partner";
  return (
    <div className="card mx-auto w-full max-w-[460px] p-8 text-center sm:p-10">
      <StarMark size={22} className="mx-auto text-gold" />
      <h2 className="mt-5 font-display text-[40px] leading-tight text-ink">Pass it to {gazer}</h2>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        {keeper}&rsquo;s sky is hidden and ready. {gazer}, answer {room.questions.length} questions to connect every
        star.
      </p>
      <button type="button" onClick={onReady} className="btn-gold press mt-8 w-full">
        I&rsquo;m {gazer}. Let&rsquo;s play
      </button>
    </div>
  );
}
