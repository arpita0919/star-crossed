"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Download, Loader2, Repeat, Sparkle } from "lucide-react";
import { useState } from "react";
import type { GameApi } from "@/hooks/use-game";
import { downloadKeepsake } from "@/lib/keepsake";
import type { Room } from "@/types/game";
import { RoundHistory } from "./RoundHistory";
import { SkyCanvas } from "./SkyCanvas";

const EASE = [0.22, 1, 0.36, 1] as const;
const LETTERS = ["A", "B", "C", "D"];

export function ConstellationReveal({ game, room }: { game: GameApi; room: Room }) {
  const reduce = useReducedMotion();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const n = room.questions.length;
  const firstTry = room.results.filter((r) => r.firstTry).length;
  const keeper = room.keeper?.name ?? "Star Keeper";
  const gazer = room.gazer?.name ?? "Stargazer";
  const partnerGone = !room.sameDevice && (!room.keeper?.connected || !room.gazer?.connected);

  const rise = (delay: number) =>
    reduce
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.3, delay } }
      : {
          initial: { opacity: 0, transform: "translateY(10px)" },
          animate: { opacity: 1, transform: "translateY(0px)" },
          transition: { duration: 0.7, ease: EASE, delay },
        };

  const save = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await downloadKeepsake(room);
    } catch {
      setSaveError("The photo couldn't be made in this browser.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1080px]">
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_440px]">
        <section className="card p-6 sm:p-8">
          <div className="mx-auto max-w-[520px]">
            <SkyCanvas
              dots={room.dots}
              mode="reveal"
              connected={n}
              label={`The finished constellation: ${room.shapeTitle}.`}
            />
          </div>
        </section>

        <section className="card p-8">
          <motion.h2
            {...rise(0.3)}
            className="font-display text-[52px] leading-[1.02] tracking-[-0.01em] text-gold sm:text-[60px]"
          >
            {room.shapeTitle}
          </motion.h2>
          <motion.p {...rise(0.45)} className="mt-3 text-[15px] text-muted">
            Drawn by {keeper}, found by {gazer}.
          </motion.p>

          <motion.dl {...rise(0.6)} className="mt-8 grid grid-cols-2 gap-6 border-y border-hair py-6">
            <div>
              <dt className="text-[13px] text-muted">Final Score</dt>
              <dd className="mt-1 font-mono text-[34px] leading-none font-medium text-ink tabular-nums">{room.score}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-muted">First-Try Accuracy</dt>
              <dd className="mt-1 font-mono text-[34px] leading-none font-medium text-ink tabular-nums">
                {firstTry}
                <span className="text-muted"> / {n}</span>
              </dd>
            </div>
          </motion.dl>

          <motion.div {...rise(0.75)} className="mt-8 space-y-3">
            <button type="button" onClick={save} disabled={saving} className="btn-gold press w-full">
              {saving ? (
                <Loader2 size={18} strokeWidth={1.5} className="animate-spin" />
              ) : (
                <Download size={17} strokeWidth={1.5} />
              )}
              Download Photo
            </button>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={game.playAgain}
                disabled={game.pending === "again" || partnerGone}
                className="btn-quiet press"
              >
                {game.pending === "again" ? (
                  <Loader2 size={15} strokeWidth={1.5} className="animate-spin" />
                ) : (
                  <Repeat size={15} strokeWidth={1.5} />
                )}
                Swap &amp; Play Again
              </button>
              <button type="button" onClick={game.leaveRoom} className="btn-quiet press">
                <Sparkle size={15} strokeWidth={1.5} />
                New Room
              </button>
            </div>
            <p className="min-h-5 text-center text-[13px]" role="status">
              {saveError ? (
                <span className="text-coral">{saveError}</span>
              ) : game.error ? (
                <span className="text-coral">{game.error}</span>
              ) : partnerGone ? (
                <span className="text-muted">Your partner has left, so swapping isn&rsquo;t possible.</span>
              ) : (
                <span className="text-muted">
                  Swapping makes {gazer} the Star Keeper next round.
                </span>
              )}
            </p>
          </motion.div>
        </section>
      </div>

      {(room.history?.length ?? 0) > 1 ? (
        <motion.section {...rise(0.85)} className="card mt-6 p-8" aria-labelledby="history-title">
          <RoundHistory history={room.history ?? []} current={room.round} />
        </motion.section>
      ) : null}

      <motion.section {...rise(0.9)} className="card mt-6 p-8" aria-labelledby="recap-title">
        <h3 id="recap-title" className="font-display text-[28px] text-ink">
          Every line, remembered
        </h3>
        <ol className="mt-4 divide-y divide-hair">
          {room.questions.map((q, i) => {
            const r = room.results[i];
            return (
              <li key={q.id} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[32px_1fr_auto] sm:items-baseline">
                <span className="font-mono text-[13px] text-muted tabular-nums">{i + 1}</span>
                <div>
                  <p className="text-[15px] text-ink">{q.prompt}</p>
                  <p className="mt-1 text-[14px] text-gold">
                    <span className="font-mono text-[12px] tabular-nums">{LETTERS[q.correctIndex]}</span>{" "}
                    {q.options[q.correctIndex]}
                  </p>
                </div>
                <p className="text-[13px] text-muted sm:text-right">
                  {r?.firstTry ? "First try" : `${r?.attempts ?? 0} tries`}{" "}
                  <span className="font-mono text-ink tabular-nums">+{r?.points ?? 0}</span>
                </p>
              </li>
            );
          })}
        </ol>
      </motion.section>
    </div>
  );
}
