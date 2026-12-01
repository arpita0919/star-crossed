"use client";

import type { Room } from "@/types/game";

const W = 1080;
const H = 1350;
const NIGHT = "#0E1220";
const CREAM = "#F3EDE2";
const MUTED = "#9AA1B8";
const GOLD = "#E8BE6F";
const STAR_D =
  "M12 0.5 C12.6 7.4 16.6 11.4 23.5 12 C16.6 12.6 12.6 16.6 12 23.5 C11.4 16.6 7.4 12.6 0.5 12 C7.4 11.4 11.4 7.4 12 0.5 Z";

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fontVar(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Renders the finished constellation as a 1080x1350 PNG keepsake. */
export async function renderKeepsake(room: Room): Promise<Blob> {
  const serif = fontVar("--font-instrument-serif", "Georgia, serif");
  const sans = fontVar("--font-geist", "sans-serif");
  const mono = fontVar("--font-geist-mono", "monospace");
  await Promise.all([
    document.fonts.load(`96px ${serif}`),
    document.fonts.load(`30px ${sans}`),
    document.fonts.load(`24px ${mono}`),
  ]).catch(() => undefined);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");

  // Night sky
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, W, H);
  const rand = seeded([...room.code].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) + room.round);
  for (let i = 0; i < 150; i++) {
    ctx.globalAlpha = 0.08 + rand() * 0.4;
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, 0.6 + rand() * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Frame
  ctx.strokeStyle = "rgba(243, 237, 226, 0.16)";
  ctx.lineWidth = 2;
  roundRect(ctx, 36, 36, W - 72, H - 72, 28);
  ctx.stroke();
  ctx.strokeStyle = "rgba(243, 237, 226, 0.06)";
  ctx.lineWidth = 1;
  roundRect(ctx, 50, 50, W - 100, H - 100, 20);
  ctx.stroke();

  // Header mark
  ctx.save();
  ctx.translate(W / 2 - 14, 92);
  ctx.scale(28 / 24, 28 / 24);
  ctx.fillStyle = GOLD;
  ctx.fill(new Path2D(STAR_D));
  ctx.restore();
  ctx.fillStyle = MUTED;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `34px ${serif}`;
  ctx.fillText("Star Crossed", W / 2, 166);

  // Constellation, fitted into the middle of the frame
  const dots = room.dots;
  const xs = dots.map((d) => d.x);
  const ys = dots.map((d) => d.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const box = 700;
  const scale = Math.min(box / Math.max(1, maxX - minX), box / Math.max(1, maxY - minY), 2.6);
  const cx = W / 2;
  const cy = 600;
  const pts = dots.map((d) => ({
    x: cx + (d.x - (minX + maxX) / 2) * scale,
    y: cy + (d.y - (minY + maxY) / 2) * scale,
  }));

  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = "rgba(232, 190, 111, 0.16)";
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();

  ctx.font = `20px ${mono}`;
  ctx.textAlign = "left";
  pts.forEach((p, i) => {
    ctx.fillStyle = "rgba(232, 190, 111, 0.18)";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(232, 190, 111, 0.85)";
    ctx.fillText(String(i + 1), p.x + 16, p.y - 16);
  });

  // Title, shrunk to fit
  ctx.textAlign = "center";
  ctx.fillStyle = CREAM;
  let size = 104;
  do {
    ctx.font = `${size}px ${serif}`;
    size -= 4;
  } while (ctx.measureText(room.shapeTitle).width > W - 200 && size > 40);
  ctx.fillText(room.shapeTitle, W / 2, 1090);

  // Players
  const names = [room.keeper?.name, room.gazer?.name].filter(Boolean).join(" & ");
  ctx.fillStyle = MUTED;
  ctx.font = `30px ${sans}`;
  ctx.fillText(names, W / 2, 1150);

  // Score line
  const firstTry = room.results.filter((r) => r.firstTry).length;
  const date = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  ctx.font = `24px ${mono}`;
  ctx.fillStyle = GOLD;
  const scoreText = `${room.score} points`;
  const rest = `   ${firstTry}/${room.results.length} first try   ${date}`;
  const totalWidth = ctx.measureText(scoreText + rest).width;
  ctx.textAlign = "left";
  const startX = W / 2 - totalWidth / 2;
  ctx.fillText(scoreText, startX, 1240);
  ctx.fillStyle = MUTED;
  ctx.fillText(rest, startX + ctx.measureText(scoreText).width, 1240);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create image"))), "image/png"),
  );
}

export async function downloadKeepsake(room: Room) {
  const blob = await renderKeepsake(room);
  const url = URL.createObjectURL(blob);
  const slug = room.shapeTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "constellation";
  const a = document.createElement("a");
  a.href = url;
  a.download = `star-crossed-${slug}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
