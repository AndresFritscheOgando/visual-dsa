import { createRng, randInt } from "./rng";
import type { GraphStatic } from "./types";

type Preset = { nodes: [string, number, number][]; edges: [number, number, number][] };

/** Hand-authored layouts: explanations can refer to these reliably. */
const PRESETS: Record<string, Preset> = {
  city: {
    nodes: [
      ["A", -10, 3],
      ["B", -6, 6.5],
      ["C", -5.5, 0],
      ["D", -1, 4],
      ["E", -1.5, -4],
      ["F", 3, 7],
      ["G", 3.5, 0.5],
      ["H", 4, -5],
      ["I", 8, 4],
      ["J", 10.5, -1],
    ],
    edges: [
      [0, 1, 4],
      [0, 2, 2],
      [1, 3, 5],
      [2, 3, 8],
      [2, 4, 10],
      [3, 5, 3],
      [3, 6, 2],
      [4, 6, 4],
      [4, 7, 3],
      [5, 8, 6],
      [6, 8, 7],
      [6, 7, 6],
      [7, 9, 9],
      [8, 9, 2],
    ],
  },
  social: {
    nodes: [
      ["Ana", -9, 3],
      ["Bo", -11, -1],
      ["Cy", -7, -2],
      ["Dee", -5, 2],
      ["Eli", -1, 5],
      ["Fay", 0, 0.5],
      ["Gus", 1, -4],
      ["Hal", 5, 3],
      ["Ivy", 6, -1.5],
      ["Jo", 9, 4],
      ["Kai", 10, 0],
      ["Lu", 8, -4.5],
    ],
    edges: [
      [0, 1, 1],
      [0, 2, 1],
      [1, 2, 1],
      [0, 3, 1],
      [2, 3, 1],
      [3, 4, 1],
      [3, 5, 1],
      [4, 5, 1],
      [5, 6, 1],
      [4, 7, 1],
      [6, 8, 1],
      [7, 8, 1],
      [7, 9, 1],
      [8, 10, 1],
      [9, 10, 1],
      [8, 11, 1],
      [10, 11, 1],
    ],
  },
  tree: {
    nodes: [
      ["1", 0, 6],
      ["2", -6, 3],
      ["3", 6, 3],
      ["4", -9, 0],
      ["5", -3, 0],
      ["6", 3, 0],
      ["7", 9, 0],
      ["8", -10.5, -3],
      ["9", -7.5, -3],
      ["10", -4.5, -3],
      ["11", -1.5, -3],
      ["12", 1.5, -3],
      ["13", 4.5, -3],
      ["14", 7.5, -3],
      ["15", 10.5, -3],
    ],
    edges: [
      [0, 1, 2],
      [0, 2, 3],
      [1, 3, 1],
      [1, 4, 4],
      [2, 5, 2],
      [2, 6, 5],
      [3, 7, 3],
      [3, 8, 1],
      [4, 9, 2],
      [4, 10, 6],
      [5, 11, 1],
      [5, 12, 3],
      [6, 13, 2],
      [6, 14, 4],
    ],
  },
  mesh: {
    nodes: Array.from({ length: 16 }, (_, i) => [
      String.fromCharCode(65 + i),
      (i % 4) * 5.5 - 8.25,
      Math.floor(i / 4) * -4.2 + 6.3,
    ]) as [string, number, number][],
    edges: [],
  },
};
{
  const rng = createRng(4242);
  const e = PRESETS.mesh.edges;
  for (let i = 0; i < 16; i++) {
    const r = Math.floor(i / 4);
    const c = i % 4;
    if (c < 3) e.push([i, i + 1, randInt(rng, 1, 9)]);
    if (r < 3) e.push([i, i + 4, randInt(rng, 1, 9)]);
    if (c < 3 && r < 3 && (r + c) % 2 === 0) e.push([i, i + 5, randInt(rng, 2, 12)]);
  }
}

export const GRAPH_PRESETS = [
  { value: "city", label: "City roads (weighted)" },
  { value: "social", label: "Social network" },
  { value: "tree", label: "Tree-like" },
  { value: "mesh", label: "Dense mesh (weighted)" },
  { value: "generated", label: "Generated (seeded)" },
];

/** Node labels the user can pick from for a preset (or a generated graph of `nodes` nodes). */
export function graphNodeLabels(preset: string, nodes: number): string[] {
  if (preset !== "generated" && PRESETS[preset]) return PRESETS[preset].nodes.map(([l]) => l);
  return Array.from({ length: Math.min(30, Math.max(5, nodes)) }, (_, i) => String(i));
}

export function makeGraph(
  preset: string,
  nodes: number,
  seed: number,
  weighted: boolean,
): GraphStatic {
  if (preset !== "generated" && PRESETS[preset]) {
    const p = PRESETS[preset];
    return {
      nodes: p.nodes.map(([label, x, y], id) => ({ id, label, x, y })),
      edges: p.edges.map(([u, v, w]) => ({ u, v, w: weighted ? w : 1 })),
      weighted,
    };
  }
  return generated(Math.min(30, Math.max(5, nodes)), seed, weighted);
}

/** Seeded random connected graph with a deterministic force-directed layout. */
function generated(n: number, seed: number, weighted: boolean): GraphStatic {
  const rng = createRng(seed);
  const edges: { u: number; v: number; w: number }[] = [];
  const key = new Set<string>();
  const add = (u: number, v: number) => {
    const k = u < v ? `${u}-${v}` : `${v}-${u}`;
    if (u === v || key.has(k)) return;
    key.add(k);
    edges.push({ u, v, w: weighted ? randInt(rng, 1, 9) : 1 });
  };
  for (let i = 1; i < n; i++) add(randInt(rng, Math.max(0, i - 4), i - 1), i);
  const extra = Math.round(n * 0.45);
  for (let k = 0; k < extra; k++) {
    const u = randInt(rng, 0, n - 1);
    add(u, Math.min(n - 1, Math.max(0, u + randInt(rng, -5, 5))));
  }
  // Fruchterman–Reingold
  const pos = Array.from({ length: n }, () => [rng() * 20 - 10, rng() * 12 - 6]);
  const area = 24 * 14;
  const kk = Math.sqrt(area / n);
  for (let it = 0; it < 300; it++) {
    const temp = 2.5 * (1 - it / 300) + 0.05;
    const disp = pos.map(() => [0, 0]);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const dx = pos[i][0] - pos[j][0];
        const dy = pos[i][1] - pos[j][1];
        const d = Math.max(0.05, Math.hypot(dx, dy));
        const f = (kk * kk) / d;
        disp[i][0] += (dx / d) * f;
        disp[i][1] += (dy / d) * f;
        disp[j][0] -= (dx / d) * f;
        disp[j][1] -= (dy / d) * f;
      }
    for (const { u, v } of edges) {
      const dx = pos[u][0] - pos[v][0];
      const dy = pos[u][1] - pos[v][1];
      const d = Math.max(0.05, Math.hypot(dx, dy));
      const f = (d * d) / kk;
      disp[u][0] -= (dx / d) * f;
      disp[u][1] -= (dy / d) * f;
      disp[v][0] += (dx / d) * f;
      disp[v][1] += (dy / d) * f;
    }
    for (let i = 0; i < n; i++) {
      const d = Math.max(0.01, Math.hypot(disp[i][0], disp[i][1]));
      pos[i][0] += (disp[i][0] / d) * Math.min(d, temp);
      pos[i][1] += (disp[i][1] / d) * Math.min(d, temp);
    }
  }
  // Normalize into a 24 × 14 frame.
  const xs = pos.map((p) => p[0]);
  const ys = pos.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const sx = 24 / Math.max(1, maxX - minX);
  const sy = 14 / Math.max(1, maxY - minY);
  const s = Math.min(sx, sy);
  return {
    nodes: pos.map((p, id) => ({
      id,
      label: String(id),
      x: (p[0] - (minX + maxX) / 2) * s,
      y: (p[1] - (minY + maxY) / 2) * s,
    })),
    edges,
    weighted,
  };
}
