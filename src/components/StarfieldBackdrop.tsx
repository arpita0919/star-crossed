"use client";

import { motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";

/**
 * The world behind every screen: the painted night sky, breathing very slowly,
 * a midnight scrim so text always reads, crisp twinkling micro-stars, and an
 * occasional shooting star across the upper sky. Fixed, behind everything, no pointer events.
 */

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

type Star = { x: number; y: number; r: number; color: string; lo: number; hi: number; dur: number; delay: number };

// Fixed seed: identical on server and client, so hydration always matches.
const STARS: Star[] = (() => {
  const rand = seeded(2207);
  return Array.from({ length: 120 }, () => {
    const bright = rand() > 0.85;
    const lo = 0.25 + rand() * 0.25;
    return {
      x: r2(rand() * 100),
      // Mostly the upper sky; the painting's hills and village own the bottom.
      y: r2(Math.pow(rand(), 1.4) * 72),
      r: r2(bright ? 0.9 + rand() * 0.3 : 0.45 + rand() * 0.35),
      color: rand() > 0.75 ? "#F6DFA6" : "#F9F6EE",
      lo: r2(lo),
      hi: r2(Math.min(1, lo + 0.3 + rand() * 0.35)),
      dur: r2(4 + rand() * 7),
      delay: r2(-rand() * 10),
    };
  });
})();

type Meteor = { id: number; left: number; top: number; angle: number; length: number; travel: number; dur: number };

/** Spawns one shooting star every 3.5 to 6 seconds, streaking down-left across the upper sky. */
function ShootingStars() {
  const [meteors, setMeteors] = useState<Meteor[]>([]);
  const next = useRef(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const spawn = () => {
      const id = ++next.current;
      setMeteors((m) => [
        ...m,
        {
          id,
          left: 35 + Math.random() * 60,
          top: 2 + Math.random() * 28,
          angle: 148 + Math.random() * 14,
          length: 110 + Math.random() * 90,
          travel: 260 + Math.random() * 220,
          dur: 0.9 + Math.random() * 0.6,
        },
      ]);
      timer = setTimeout(spawn, 3500 + Math.random() * 2500);
    };
    timer = setTimeout(spawn, 1800);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      {meteors.map((m) => (
        <div
          key={m.id}
          className="absolute"
          style={{ left: `${m.left}%`, top: `${m.top}%`, transform: `rotate(${m.angle}deg)`, transformOrigin: "0 50%" }}
        >
          <motion.div
            className="relative flex items-center"
            initial={{ opacity: 0, transform: "translateX(0px)" }}
            animate={{ opacity: [0, 1, 1, 0], transform: `translateX(${m.travel}px)` }}
            transition={{ duration: m.dur, ease: [0.3, 0, 0.6, 1], times: [0, 0.15, 0.7, 1] }}
            onAnimationComplete={() => setMeteors((all) => all.filter((x) => x.id !== m.id))}
          >
            {/* Tail fades back toward where it came from */}
            <span
              className="block h-[1.5px] rounded-full"
              style={{
                width: m.length,
                background: "linear-gradient(90deg, rgb(255 249 235 / 0) 0%, rgb(255 249 235 / 0.55) 100%)",
              }}
            />
            {/* Glowing head */}
            <span
              className="-ml-[2px] block size-[3px] rounded-full bg-[#FFF9EB]"
              style={{ boxShadow: "0 0 6px 2px rgb(255 249 235 / 0.7), 0 0 14px 4px rgb(255 249 235 / 0.25)" }}
            />
          </motion.div>
        </div>
      ))}
    </>
  );
}

export function StarfieldBackdrop() {
  const reduce = useReducedMotion() ?? false;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#060D1A]">
      {/* The painting, breathing very slowly */}
      <motion.div
        className="absolute inset-0"
        initial={{ transform: "scale(1.02)" }}
        animate={reduce ? undefined : { transform: ["scale(1.02)", "scale(1.06)", "scale(1.02)"] }}
        transition={{ duration: 24, ease: "easeInOut", repeat: Infinity }}
      >
        <Image src="/sky-bg.jpg" alt="" fill priority sizes="100vw" className="object-cover object-center" />
      </motion.div>

      {/* Midnight scrim so the bright swirls never wash out text or stars */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(6, 13, 26, 0.52) 0%, rgba(7, 15, 30, 0.42) 50%, rgba(5, 11, 22, 0.68) 100%)",
        }}
      />

      {/* Micro-stars */}
      <svg className="absolute inset-0 h-full w-full">
        {STARS.map((s, i) => (
          <circle
            key={i}
            cx={`${s.x}%`}
            cy={`${s.y}%`}
            r={s.r}
            fill={s.color}
            className="twinkle"
            style={
              {
                "--lo": s.lo,
                "--hi": s.hi,
                "--dur": `${s.dur}s`,
                "--delay": `${s.delay}s`,
                opacity: s.lo,
              } as CSSProperties
            }
          />
        ))}
      </svg>

      {reduce ? null : <ShootingStars />}
    </div>
  );
}
