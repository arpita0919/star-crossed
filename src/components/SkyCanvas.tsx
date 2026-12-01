"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useRef, useState, type MouseEvent } from "react";
import { SKY_SIZE, type DotPoint } from "@/types/game";

const GOLD = "#E8BE6F";
const CREAM = "#F3EDE2";
const MUTED = "#9AA1B8";
const PERI = "#8DA4F7";
const EASE = [0.22, 1, 0.36, 1] as const;
export const GRID = 25;

export type Ping = { key: number; starId: number; from: "me" | "partner" };

// A few faint fixed specks so the sky never reads as an empty box.
const SPECKS = [
  [34, 52], [88, 318], [142, 96], [205, 364], [262, 40], [318, 226], [372, 128], [56, 196],
  [176, 248], [352, 342], [236, 158], [118, 382], [298, 92], [20, 128], [384, 20],
] as const;

type Props = {
  dots: DotPoint[];
  mode: "studio" | "play" | "reveal";
  /** Lines drawn so far (play/reveal). Line k joins star k to k+1, wrapping to star 1. */
  connected?: number;
  /** Studio: the planned star count, so the closing line shows when the shape is complete. */
  total?: number;
  showGrid?: boolean;
  snap?: boolean;
  onPlot?: (x: number, y: number) => void;
  onStarTap?: (id: number) => void;
  pings?: Ping[];
  label: string;
};

/** Number labels sit up and to the right, clear of the halo ring, flipping inward near the edges. */
const labelPos = (d: DotPoint) => ({
  x: d.x > SKY_SIZE - 30 ? d.x - 24 : d.x + 13,
  y: d.y < 26 ? d.y + 22 : d.y - 12,
});

export function SkyCanvas({
  dots,
  mode,
  connected = 0,
  total = dots.length,
  showGrid = false,
  snap = false,
  onPlot,
  onStarTap,
  pings = [],
  label,
}: Props) {
  const reduce = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);

  const n = dots.length;
  const studio = mode === "studio";
  const finished = mode === "reveal" || (n > 0 && connected >= n);
  const nextStar = !finished && mode === "play" && n > 1 ? (connected + 1) % n : -1;

  const toSky = (e: MouseEvent<SVGSVGElement>) => {
    const rect = svgRef.current!.getBoundingClientRect();
    let x = ((e.clientX - rect.left) / rect.width) * SKY_SIZE;
    let y = ((e.clientY - rect.top) / rect.height) * SKY_SIZE;
    if (snap) {
      x = Math.round(x / GRID) * GRID;
      y = Math.round(y / GRID) * GRID;
    }
    const pad = 12;
    return {
      x: Math.round(Math.min(SKY_SIZE - pad, Math.max(pad, x))),
      y: Math.round(Math.min(SKY_SIZE - pad, Math.max(pad, y))),
    };
  };

  const canPlot = studio && onPlot && n < total;

  const edges: { k: number; a: DotPoint; b: DotPoint }[] = [];
  if (!studio) {
    for (let k = 0; k < Math.min(connected, n); k++) {
      edges.push({ k, a: dots[k], b: dots[(k + 1) % n] });
    }
  }

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${SKY_SIZE} ${SKY_SIZE}`}
      role="img"
      aria-label={label}
      className={`block aspect-square w-full touch-manipulation rounded-[20px] border border-white/15 bg-[#050E1C]/75 select-none ${
        canPlot ? "cursor-crosshair" : ""
      }`}
      onClick={(e) => {
        if (!canPlot) return;
        const p = toSky(e);
        onPlot!(p.x, p.y);
      }}
      onMouseMove={(e) => (canPlot ? setGhost(toSky(e)) : undefined)}
      onMouseLeave={() => setGhost(null)}
    >
      {SPECKS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={0.7} fill={CREAM} opacity={0.18} />
      ))}

      {showGrid ? (
        <g fill={CREAM} opacity={0.14}>
          {Array.from({ length: SKY_SIZE / GRID - 1 }, (_, i) =>
            Array.from({ length: SKY_SIZE / GRID - 1 }, (_, j) => (
              <circle key={`${i}-${j}`} cx={(i + 1) * GRID} cy={(j + 1) * GRID} r={0.9} />
            )),
          )}
        </g>
      ) : null}

      {/* Reveal: the finished shape, filled with a warm starlight tint */}
      {mode === "reveal" && n > 2 ? (
        <motion.polygon
          points={dots.map((d) => `${d.x},${d.y}`).join(" ")}
          fill={GOLD}
          fillOpacity={0.16}
          stroke="none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, ease: EASE, delay: 0.5 }}
        />
      ) : null}

      {/* Studio guide lines */}
      {studio ? (
        <g pointerEvents="none">
          {dots.slice(1).map((d, i) => (
            <line
              key={`g-${d.id}`}
              x1={dots[i].x}
              y1={dots[i].y}
              x2={d.x}
              y2={d.y}
              stroke={CREAM}
              strokeOpacity={0.35}
              strokeWidth={1}
            />
          ))}
          {n === total && n > 2 ? (
            <line
              x1={dots[n - 1].x}
              y1={dots[n - 1].y}
              x2={dots[0].x}
              y2={dots[0].y}
              stroke={GOLD}
              strokeOpacity={0.7}
              strokeWidth={1}
              strokeDasharray="4 6"
            />
          ) : null}
          {ghost && n > 0 ? (
            <line
              x1={dots[n - 1].x}
              y1={dots[n - 1].y}
              x2={ghost.x}
              y2={ghost.y}
              stroke={CREAM}
              strokeOpacity={0.15}
              strokeWidth={1}
              strokeDasharray="2 5"
            />
          ) : null}
        </g>
      ) : null}

      {/* Earned lines */}
      <g pointerEvents="none">
        {edges.map(({ k, a, b }) => (
          <motion.line
            key={`e-${k}`}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={GOLD}
            strokeWidth={2}
            strokeLinecap="round"
            initial={{ pathLength: mode === "play" && !reduce ? 0 : 1 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.65, ease: EASE }}
          />
        ))}
      </g>

      {/* Partner taps */}
      <g pointerEvents="none">
        <AnimatePresence>
          {pings.map((p) => {
            const d = dots[p.starId];
            if (!d) return null;
            return (
              <motion.circle
                key={p.key}
                cx={d.x}
                cy={d.y}
                fill="none"
                stroke={p.from === "partner" ? PERI : GOLD}
                strokeWidth={1.5}
                initial={{ r: 6, opacity: 0.8 }}
                animate={{ r: 34, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0.3 : 1.1, ease: EASE }}
              />
            );
          })}
        </AnimatePresence>
      </g>

      {/* Stars */}
      {dots.map((d, i) => {
        const lit = !studio && (finished || i <= connected);
        const isNext = i === nextStar;
        const lp = labelPos(d);
        return (
          <g key={`s-${d.id}`}>
            {isNext ? (
              <>
                <circle cx={d.x} cy={d.y} r={15} fill={GOLD} opacity={0.08} />
                <circle cx={d.x} cy={d.y} r={13} fill="none" stroke={GOLD} strokeWidth={1} className="halo" />
              </>
            ) : null}
            {lit ? <circle cx={d.x} cy={d.y} r={9} fill={GOLD} opacity={0.14} /> : null}
            <motion.circle
              cx={d.x}
              cy={d.y}
              initial={studio && !reduce ? { r: 0.5, opacity: 0 } : false}
              animate={{ r: lit ? 4.5 : 3.5, opacity: 1 }}
              transition={{ duration: 0.4, ease: EASE }}
              fill={lit ? GOLD : CREAM}
              style={{ transition: "fill 400ms ease-out" }}
            />
            <text
              x={lp.x}
              y={lp.y}
              fontSize={10}
              fill={lit ? GOLD : MUTED}
              className="font-mono tabular-nums"
              pointerEvents="none"
            >
              {i + 1}
            </text>
            {onStarTap ? (
              <circle
                cx={d.x}
                cy={d.y}
                r={16}
                fill="transparent"
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onStarTap(i);
                }}
              >
                <title>{`Tap star ${i + 1} to point it out`}</title>
              </circle>
            ) : null}
          </g>
        );
      })}

      {/* Ghost of the next star while plotting */}
      {ghost && canPlot ? (
        <circle cx={ghost.x} cy={ghost.y} r={3.5} fill={CREAM} opacity={0.35} pointerEvents="none" />
      ) : null}
    </svg>
  );
}
