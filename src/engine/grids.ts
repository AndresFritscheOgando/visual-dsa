import type { GridInput } from "./module";
import { createRng, randInt, shuffle } from "./rng";

export const GRID_SIZES: Record<string, [number, number]> = {
  small: [13, 21],
  medium: [19, 31],
  large: [27, 45],
};

export const MAZES = [
  { value: "maze", label: "Maze (recursive division)" },
  { value: "random", label: "Random walls" },
  { value: "trap", label: "Trap (dead-end cup)" },
  { value: "empty", label: "Empty" },
];

export function makeGrid(size: string, maze: string, seed: number): GridInput {
  const [rows, cols] = GRID_SIZES[size] ?? GRID_SIZES.medium;
  const walls = new Uint8Array(rows * cols);
  const at = (r: number, c: number) => r * cols + c;
  const rng = createRng(seed);
  let start = at(Math.floor(rows / 2), 2);
  let goal = at(Math.floor(rows / 2), cols - 3);

  if (maze === "maze") {
    for (let c = 0; c < cols; c++) {
      walls[at(0, c)] = 1;
      walls[at(rows - 1, c)] = 1;
    }
    for (let r = 0; r < rows; r++) {
      walls[at(r, 0)] = 1;
      walls[at(r, cols - 1)] = 1;
    }
    divide(walls, cols, 1, 1, rows - 2, cols - 2, rng);
    start = at(1, 1);
    goal = at(rows - 2, cols - 2);
  } else if (maze === "random") {
    for (let i = 0; i < walls.length; i++) walls[i] = rng() < 0.27 ? 1 : 0;
  } else if (maze === "trap") {
    // A cup that opens away from the goal: greedy search dives in and has to back out.
    const mid = Math.floor(rows / 2);
    const cx = Math.floor(cols * 0.42);
    const h = Math.floor(rows * 0.32);
    const w = Math.floor(cols * 0.22);
    for (let r = mid - h; r <= mid + h; r++) walls[at(r, cx)] = 1;
    for (let c = cx - w; c <= cx; c++) {
      walls[at(mid - h, c)] = 1;
      walls[at(mid + h, c)] = 1;
    }
    start = at(mid, cx - Math.floor(w / 2));
  }
  walls[start] = 0;
  walls[goal] = 0;
  return { rows, cols, walls, start, goal };
}

/** Recursive division on odd-aligned chambers (walls on even rows/cols). */
function divide(
  walls: Uint8Array,
  cols: number,
  r0: number,
  c0: number,
  r1: number,
  c1: number,
  rng: () => number,
): void {
  const h = r1 - r0 + 1;
  const w = c1 - c0 + 1;
  if (h < 3 || w < 3) return;
  const horizontal = h > w ? true : w > h ? false : rng() < 0.5;
  if (horizontal) {
    const evens: number[] = [];
    for (let r = r0 + 1; r < r1; r++) if (r % 2 === 0) evens.push(r);
    if (!evens.length) return;
    const wr = evens[randInt(rng, 0, evens.length - 1)];
    const odds: number[] = [];
    for (let c = c0; c <= c1; c++) if (c % 2 === 1) odds.push(c);
    const gap = odds[randInt(rng, 0, odds.length - 1)];
    for (let c = c0; c <= c1; c++) if (c !== gap) walls[wr * cols + c] = 1;
    divide(walls, cols, r0, c0, wr - 1, c1, rng);
    divide(walls, cols, wr + 1, c0, r1, c1, rng);
  } else {
    const evens: number[] = [];
    for (let c = c0 + 1; c < c1; c++) if (c % 2 === 0) evens.push(c);
    if (!evens.length) return;
    const wc = evens[randInt(rng, 0, evens.length - 1)];
    const odds: number[] = [];
    for (let r = r0; r <= r1; r++) if (r % 2 === 1) odds.push(r);
    const gap = odds[randInt(rng, 0, odds.length - 1)];
    for (let r = r0; r <= r1; r++) if (r !== gap) walls[r * cols + wc] = 1;
    divide(walls, cols, r0, c0, r1, wc - 1, rng);
    divide(walls, cols, r0, wc + 1, r1, c1, rng);
  }
}

/** 4-neighbour order: up, right, down, left. */
export function gridNeighbors(g: GridInput, u: number): number[] {
  const r = Math.floor(u / g.cols);
  const c = u % g.cols;
  const out: number[] = [];
  if (r > 0) out.push(u - g.cols);
  if (c < g.cols - 1) out.push(u + 1);
  if (r < g.rows - 1) out.push(u + g.cols);
  if (c > 0) out.push(u - 1);
  return out.filter((v) => !g.walls[v]);
}

export { shuffle };
