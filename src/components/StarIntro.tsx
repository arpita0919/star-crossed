"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { STAR_PATH } from "./star-mark";

const SEEN_KEY = "sc-intro-seen";
const FALL_MS = 1500;
const HOLD_MS = 380;
const ZOOM_S = 0.85;
const EASE = [0.22, 1, 0.36, 1] as const;
const TRAIL = 22;
const STAR_SIZE = 28;

type Stage = "fall" | "land" | "zoom" | "skip" | "done";
type Point = { x: number; y: number };

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

function arc(p: number, w: number, h: number): Point {
  // Quadratic curve from the upper-right sky, bowing left, settling at center.
  const p0 = { x: w * 0.88, y: h * 0.06 };
  const c = { x: w * 0.6, y: h * 0.02 };
  const p1 = { x: w / 2, y: h / 2 };
  const u = 1 - p;
  return {
    x: u * u * p0.x + 2 * u * p * c.x + p * p * p1.x,
    y: u * u * p0.y + 2 * u * p * c.y + p * p * p1.y,
  };
}

/**
 * Plays once per session: a star falls, lands with a ripple, and opens into the front page.
 * Clicking anywhere skips. Reduced motion skips it entirely.
 */
export function StarIntro({ onReveal, onDone }: { onReveal: () => void; onDone: () => void }) {
  const [stage, setStage] = useState<Stage>("fall");
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [progress, setProgress] = useState(0);
  const revealed = useRef(false);

  const reveal = useRef(onReveal);
  const done = useRef(onDone);
  useEffect(() => {
    reveal.current = onReveal;
    done.current = onDone;
  });

  const fireReveal = () => {
    if (revealed.current) return;
    revealed.current = true;
    reveal.current();
  };

  // Read once per mount. A ref survives Strict Mode's double effect run in development.
  const seenRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (seenRef.current === null) {
      try {
        seenRef.current = window.sessionStorage.getItem(SEEN_KEY) === "1";
        window.sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        seenRef.current = false;
      }
    }
    const seen = seenRef.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    if (seen || reduce) {
      raf = requestAnimationFrame(() => {
        revealed.current = true;
        reveal.current();
        setStage("done");
        done.current();
      });
      return () => cancelAnimationFrame(raf);
    }

    const start = performance.now();
    let sized = false;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / FALL_MS);
      if (!sized) {
        sized = true;
        setSize({ w: window.innerWidth, h: window.innerHeight });
      }
      setProgress(easeOutCubic(t));
      if (t < 1) raf = requestAnimationFrame(tick);
      else setStage((s) => (s === "fall" ? "land" : s));
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // land -> zoom after a short hold
  useEffect(() => {
    if (stage !== "land") return;
    const t = setTimeout(() => setStage((s) => (s === "land" ? "zoom" : s)), HOLD_MS);
    return () => clearTimeout(t);
  }, [stage]);

  const skip = () => {
    if (stage === "fall" || stage === "land") setStage("skip");
  };

  const w = size?.w ?? 0;
  const h = size?.h ?? 0;
  const head = size ? arc(progress, w, h) : null;
  const falling = stage === "fall" && head;

  return (
    <AnimatePresence>
      {stage !== "done" ? (
        <motion.div
          key="intro"
          className="fixed inset-0 z-50 cursor-pointer overflow-hidden"
          onPointerDown={skip}
          initial={{ opacity: 1 }}
          animate={{ opacity: stage === "zoom" || stage === "skip" ? 0 : 1 }}
          transition={{
            duration: stage === "skip" ? 0.25 : ZOOM_S,
            ease: EASE,
            delay: stage === "zoom" ? 0.12 : 0,
          }}
          onAnimationStart={() => {
            if (stage === "zoom" || stage === "skip") fireReveal();
          }}
          onAnimationComplete={() => {
            if (stage === "zoom" || stage === "skip") {
              setStage("done");
              done.current();
            }
          }}
          aria-hidden
        >
          <div
            className="absolute inset-0"
            style={{ background: "#060D1A" }}
          />

          {falling ? (
            <svg className="absolute inset-0 h-full w-full" width={w} height={h}>
              {Array.from({ length: TRAIL }, (_, i) => {
                const p = Math.max(0, progress - (i + 1) * 0.012 * (1 - progress * 0.6));
                const pt = arc(p, w, h);
                const k = 1 - i / TRAIL;
                return (
                  <circle key={i} cx={pt.x} cy={pt.y} r={0.4 + 2.2 * k} fill="#E8BE6F" opacity={0.5 * k * k} />
                );
              })}
              <g
                transform={`translate(${head.x - STAR_SIZE / 2} ${head.y - STAR_SIZE / 2}) rotate(${progress * 90} ${STAR_SIZE / 2} ${STAR_SIZE / 2})`}
              >
                <circle cx={STAR_SIZE / 2} cy={STAR_SIZE / 2} r={STAR_SIZE * 0.55} fill="#E8BE6F" opacity={0.12} />
                <path d={STAR_PATH} fill="#E8BE6F" transform={`scale(${STAR_SIZE / 24})`} />
              </g>
            </svg>
          ) : null}

          {stage !== "fall" ? (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
              <motion.div
                className="absolute top-1/2 left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold"
                initial={{ opacity: 0.6, transform: "scale(1)" }}
                animate={{ opacity: 0, transform: "scale(14)" }}
                transition={{ duration: 1.1, ease: EASE }}
              />
              <motion.div
                initial={{ transform: "scale(1)", opacity: 1 }}
                animate={
                  stage === "zoom"
                    ? { transform: "scale(26)", opacity: 0 }
                    : { transform: "scale(1)", opacity: 1 }
                }
                transition={{ duration: ZOOM_S, ease: EASE }}
                style={{ width: STAR_SIZE, height: STAR_SIZE }}
              >
                <svg width={STAR_SIZE} height={STAR_SIZE} viewBox="0 0 24 24" className="block">
                  <circle cx="12" cy="12" r="13" fill="#E8BE6F" opacity="0.12" />
                  <path d={STAR_PATH} fill="#E8BE6F" />
                </svg>
              </motion.div>
            </div>
          ) : null}

          <motion.p
            className="absolute inset-x-0 bottom-10 text-center text-[13px] text-muted"
            initial={{ opacity: 0 }}
            animate={{ opacity: stage === "fall" ? 0.8 : 0 }}
            transition={{ duration: 0.6, delay: stage === "fall" ? 0.5 : 0 }}
          >
            Click anywhere to skip
          </motion.p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
