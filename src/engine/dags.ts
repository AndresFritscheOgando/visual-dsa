import { createRng, randInt, shuffle } from "./rng";
import type { GraphStatic } from "./types";

type Preset = { nodes: [string, number, number][]; edges: [number, number][] };

/**
 * Hand-authored directed graphs (u → v means "u must come before v"), laid out
 * left to right so arrows mostly point forward. Captions and content refer to them.
 */
const DAG_PRESETS: Record<string, Preset> = {
  courses: {
    nodes: [
      ["CS1", -11, 3],
      ["Math", -11, -3.5],
      ["CS2", -5.5, 3.5],
      ["Disc", -5.5, -1],
      ["DS", 0, 1],
      ["Arch", 0, 6],
      ["Algo", 5.5, -3],
      ["OS", 5.5, 5],
      ["DB", 5.5, 1],
      ["AI", 11, -1],
    ],
    edges: [
      [0, 2],
      [1, 3],
      [1, 6],
      [2, 4],
      [2, 5],
      [3, 4],
      [4, 6],
      [4, 7],
      [4, 8],
      [5, 7],
      [6, 9],
      [8, 9],
    ],
  },
  build: {
    nodes: [
      ["core", -12, 0],
      ["util", -8, 3],
      ["log", -8, -3],
      ["json", -4, 4],
      ["http", -4, -1.5],
      ["cli", -4, 8],
      ["db", 0, 4],
      ["auth", 4, -1],
      ["api", 8, 2],
      ["app", 12, 3],
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 3],
      [1, 4],
      [1, 5],
      [2, 4],
      [3, 6],
      [4, 7],
      [5, 9],
      [6, 7],
      [6, 8],
      [7, 8],
      [8, 9],
    ],
  },
  cyclic: {
    nodes: [
      ["A", -10, 0],
      ["B", -5, 3],
      ["C", -5, -3],
      ["D", 0, 0],
      ["E", 5, 3],
      ["F", 5, -3],
      ["G", 10, 4.5],
      ["H", 0, -5.5],
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 3],
      [2, 7],
      [3, 4],
      [4, 5],
      [4, 6],
      [5, 3],
    ],
  },
};

export const DAG_OPTIONS = [
  { value: "courses", label: "Course prerequisites" },
  { value: "build", label: "Package build order" },
  { value: "cyclic", label: "Contains a cycle" },
  { value: "generated", label: "Generated DAG (seeded)" },
];

export function makeDag(preset: string, nodes: number, seed: number): GraphStatic {
  const p = DAG_PRESETS[preset];
  if (preset !== "generated" && p) {
    return {
      nodes: p.nodes.map(([label, x, y], id) => ({ id, label, x, y })),
      edges: p.edges.map(([u, v]) => ({ u, v, w: 1 })),
      weighted: false,
      directed: true,
      outputLabel: "order",
    };
  }
  return generatedDag(Math.min(20, Math.max(5, nodes)), seed);
}

/**
 * Seeded DAG: edges only go from a lower hidden rank to a higher one, so it is
 * acyclic by construction. Layered layout: x = longest path from a source.
 */
function generatedDag(n: number, seed: number): GraphStatic {
  const rng = createRng(seed);
  const rank = shuffle(
    rng,
    Array.from({ length: n }, (_, i) => i),
  );
  // byRank[r] = node id with rank r
  const byRank: number[] = [];
  rank.forEach((r, id) => {
    byRank[r] = id;
  });
  const edges: { u: number; v: number; w: number }[] = [];
  const seen = new Set<string>();
  const add = (ru: number, rv: number) => {
    const u = byRank[ru];
    const v = byRank[rv];
    const k = `${u}-${v}`;
    if (ru >= rv || seen.has(k)) return;
    seen.add(k);
    edges.push({ u, v, w: 1 });
  };
  for (let r = 1; r < n; r++) {
    if (rng() < 0.15) continue; // an extra source
    add(randInt(rng, Math.max(0, r - 4), r - 1), r);
    if (rng() < 0.4) add(randInt(rng, Math.max(0, r - 5), r - 1), r);
  }
  for (let k = 0; k < Math.round(n * 0.25); k++) {
    const a = randInt(rng, 0, n - 2);
    add(a, Math.min(n - 1, a + randInt(rng, 1, 4)));
  }
  edges.sort((a, b) => a.u - b.u || a.v - b.v);

  // Longest-path layering in rank order (ranks are a topological order).
  const layer = new Array<number>(n).fill(0);
  for (let r = 0; r < n; r++) {
    const u = byRank[r];
    for (const e of edges) if (e.u === u) layer[e.v] = Math.max(layer[e.v], layer[u] + 1);
  }
  const L = Math.max(...layer) + 1;
  const cols: number[][] = Array.from({ length: L }, () => []);
  for (let r = 0; r < n; r++) cols[layer[byRank[r]]].push(byRank[r]);
  const y = new Array<number>(n).fill(0);
  cols.forEach((col, li) => {
    // Order each layer by the mean height of its parents (fewer crossings).
    if (li > 0) {
      const bary = (v: number) => {
        const ps = edges.filter((e) => e.v === v).map((e) => y[e.u]);
        return ps.length ? ps.reduce((s, x) => s + x, 0) / ps.length : 0;
      };
      col.sort((a, b) => bary(b) - bary(a) || a - b);
    }
    const gap = Math.min(3.4, 15 / Math.max(1, col.length));
    col.forEach((id, i) => {
      y[id] = ((col.length - 1) / 2 - i) * gap + (li % 2 ? 0.6 : 0);
    });
  });
  const width = Math.min(26, Math.max(10, (L - 1) * 4.5));
  return {
    nodes: Array.from({ length: n }, (_, id) => ({
      id,
      label: String(id),
      x: L > 1 ? (layer[id] / (L - 1) - 0.5) * width : 0,
      y: y[id],
    })),
    edges,
    weighted: false,
    directed: true,
    outputLabel: "order",
  };
}
