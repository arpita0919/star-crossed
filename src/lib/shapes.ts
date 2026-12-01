import { DIFFICULTY_DOTS, SKY_SIZE, type Difficulty, type DotPoint } from "@/types/game";

/**
 * Curated constellation silhouettes for "Generate Shape".
 * Each outline is drawn in a 0-100 design space, in perimeter order, so connecting
 * the stars 1 -> N -> 1 traces the figure. They're fitted into the 400x400 sky at use time.
 */

type Outline = { name: string; points: [number, number][] };

const PAD = 45;

/** Points evenly around a circle, starting at `start` degrees (0 = right, y down). */
function ring(n: number, cx: number, cy: number, r: number, start: number) {
  return Array.from({ length: n }, (_, i) => {
    const a = ((start + (360 / n) * i) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as [number, number];
  });
}

// Five-point star drawn the classic way, skipping a vertex each time (0, 2, 4, 1, 3).
const pentagon = ring(5, 50, 50, 50, -90);
const STAR_POINTS = [0, 2, 4, 1, 3].map((i) => pentagon[i]);

export const SHAPES: Record<Difficulty, Outline[]> = {
  easy: [
    { name: "Paper Boat", points: [[42, 0], [64, 40], [100, 40], [76, 66], [10, 66]] },
    { name: "Heart", points: [[50, 24], [88, 4], [50, 100], [2, 34], [16, 4]] },
    { name: "House", points: [[50, 0], [100, 45], [100, 100], [0, 100], [0, 45]] },
    { name: "Crown", points: [[0, 70], [10, 0], [50, 40], [90, 0], [100, 70]] },
    { name: "Diamond", points: [[25, 0], [75, 0], [100, 30], [50, 100], [0, 30]] },
    { name: "Star", points: STAR_POINTS },
  ],
  medium: [
    {
      name: "Crescent Moon",
      points: [[75, 6.7], [25, 6.7], [0, 50], [25, 93.3], [75, 93.3], [43.7, 78.3], [32, 50], [43.7, 21.7]],
    },
    { name: "Fox", points: [[12, 0], [36, 30], [64, 30], [88, 0], [100, 52], [58, 98], [42, 98], [0, 52]] },
    { name: "Lighthouse", points: [[44, 0], [56, 0], [68, 14], [72, 24], [82, 100], [18, 100], [28, 24], [32, 14]] },
    { name: "Coffee Cup", points: [[10, 10], [75, 10], [97, 22], [97, 52], [73, 60], [62, 95], [23, 95], [12, 55]] },
    { name: "Butterfly", points: [[50, 25], [95, 5], [80, 50], [88, 90], [50, 70], [12, 90], [20, 50], [5, 5]] },
    { name: "Mountain Peak", points: [[0, 100], [22, 55], [35, 65], [55, 0], [70, 38], [80, 28], [90, 62], [100, 100]] },
  ],
  hard: [
    {
      name: "Cat",
      points: [[15, 0], [35, 20], [65, 20], [85, 0], [92, 38], [78, 52], [95, 85], [85, 100], [15, 100], [5, 85], [22, 52], [8, 38]],
    },
    {
      name: "Swan",
      points: [[0, 12], [15, 0], [24, 8], [20, 35], [32, 58], [60, 54], [100, 38], [88, 70], [68, 92], [28, 92], [10, 68], [9, 30]],
    },
    {
      name: "Origami Crane",
      points: [[2, 22], [8, 18], [38, 58], [45, 0], [55, 45], [85, 5], [65, 58], [100, 30], [75, 72], [52, 82], [35, 72], [10, 30]],
    },
    {
      name: "Castle",
      points: [[0, 100], [0, 10], [20, 10], [20, 35], [38, 35], [38, 25], [62, 25], [62, 35], [80, 35], [80, 10], [100, 10], [100, 100]],
    },
    {
      name: "Guitar",
      points: [[45, 0], [55, 0], [54, 40], [75, 48], [66, 66], [82, 84], [60, 99], [40, 99], [18, 84], [34, 66], [25, 48], [46, 40]],
    },
    {
      name: "Lantern",
      points: [[42, 0], [58, 0], [72, 15], [80, 25], [80, 80], [70, 92], [62, 100], [38, 100], [30, 92], [20, 80], [20, 25], [28, 15]],
    },
  ],
};

/** Fits an outline into the sky with 45px padding, keeping its proportions, centered. */
export function placeShape(shape: Outline): DotPoint[] {
  const xs = shape.points.map(([x]) => x);
  const ys = shape.points.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const w = Math.max(...xs) - minX || 1;
  const h = Math.max(...ys) - minY || 1;
  const box = SKY_SIZE - PAD * 2;
  const scale = Math.min(box / w, box / h);
  const offX = (SKY_SIZE - w * scale) / 2;
  const offY = (SKY_SIZE - h * scale) / 2;
  return shape.points.map(([x, y], id) => ({
    id,
    x: Math.round(offX + (x - minX) * scale),
    y: Math.round(offY + (y - minY) * scale),
  }));
}

// Every outline must have exactly as many stars as its difficulty asks for.
for (const d of Object.keys(SHAPES) as Difficulty[]) {
  for (const s of SHAPES[d]) {
    if (s.points.length !== DIFFICULTY_DOTS[d]) {
      throw new Error(`Shape "${s.name}" has ${s.points.length} stars; ${d} needs ${DIFFICULTY_DOTS[d]}.`);
    }
  }
}
