import { TraceBuilder } from "./builder";
import { makeGraph } from "./graphs";
import { gridNeighbors, makeGrid } from "./grids";
import type { BuildExtra, GridInput, SettingValues } from "./module";
import {
  CELL,
  type GraphSnapshot,
  type GraphStatic,
  type GridSnapshot,
  type GridStatic,
  type VisualState,
} from "./types";

export interface Neighbor {
  v: number;
  w: number;
  /** Edge index (graph space only). */
  e: number;
}

/**
 * A search space hides whether an algorithm runs on a grid or a graph:
 * the algorithm sets node/edge states and emits; the space builds snapshots.
 */
export interface SearchSpace {
  kind: "grid" | "graph";
  n: number;
  start: number;
  goal: number;
  weighted: boolean;
  neighbors(u: number): Neighbor[];
  name(u: number): string;
  heuristic(u: number, kind?: string): number;
  setNode(u: number, s: VisualState, note?: string): void;
  getNode(u: number): VisualState;
  setEdge(e: number, s: VisualState): void;
  b: TraceBuilder<GridSnapshot | GraphSnapshot, GridStatic | GraphStatic>;
  snap(): GridSnapshot | GraphSnapshot;
}

const TO_CELL: Partial<Record<VisualState, number>> = {
  idle: CELL.empty,
  frontier: CELL.frontier,
  visited: CELL.visited,
  special: CELL.current,
  active: CELL.current,
  done: CELL.path,
  rejected: CELL.visited,
  moving: CELL.current,
};

export function gridSpace(g: GridInput): SearchSpace {
  const cells = new Uint8Array(g.rows * g.cols);
  g.walls.forEach((w, i) => {
    cells[i] = w ? CELL.wall : CELL.empty;
  });
  cells[g.start] = CELL.start;
  cells[g.goal] = CELL.goal;
  const states: VisualState[] = Array(cells.length).fill("idle");
  const st: GridStatic = { rows: g.rows, cols: g.cols, start: g.start, goal: g.goal };
  const b = new TraceBuilder<GridSnapshot | GraphSnapshot, GridStatic | GraphStatic>("grid", st);
  const gr = Math.floor(g.goal / g.cols);
  const gc = g.goal % g.cols;
  return {
    kind: "grid",
    n: cells.length,
    start: g.start,
    goal: g.goal,
    weighted: false,
    neighbors: (u) => gridNeighbors(g, u).map((v) => ({ v, w: 1, e: -1 })),
    name: (u) => `(${Math.floor(u / g.cols)}, ${u % g.cols})`,
    heuristic(u, kind = "manhattan") {
      const r = Math.floor(u / g.cols);
      const c = u % g.cols;
      const dr = Math.abs(r - gr);
      const dc = Math.abs(c - gc);
      if (kind === "zero") return 0;
      if (kind === "euclidean") return Math.hypot(dr, dc);
      if (kind === "greedy") return (dr + dc) * 5;
      return dr + dc;
    },
    setNode(u, s) {
      states[u] = s;
      if (u === g.start || u === g.goal) {
        // Start/goal keep their identity; the path still lights them.
        return;
      }
      cells[u] = TO_CELL[s] ?? CELL.empty;
    },
    getNode: (u) => states[u],
    setEdge() {},
    b,
    snap: () => ({ cells: cells.slice() }),
  };
}

export function graphSpace(st: GraphStatic, start: number, goal: number): SearchSpace {
  const n = st.nodes.length;
  const nodes: { state: VisualState; note: string }[] = st.nodes.map(() => ({
    state: "idle",
    note: "",
  }));
  const edges: VisualState[] = st.edges.map(() => "idle");
  const adj: Neighbor[][] = Array.from({ length: n }, () => []);
  st.edges.forEach(({ u, v, w }, e) => {
    adj[u].push({ v, w, e });
    adj[v].push({ v: u, w, e });
  });
  const b = new TraceBuilder<GridSnapshot | GraphSnapshot, GridStatic | GraphStatic>("graph", st);
  const goalNode = st.nodes[goal];
  return {
    kind: "graph",
    n,
    start,
    goal,
    weighted: st.weighted,
    neighbors: (u) => adj[u],
    name: (u) => st.nodes[u].label,
    heuristic: (u) => Math.hypot(st.nodes[u].x - goalNode.x, st.nodes[u].y - goalNode.y) / 3,
    setNode(u, s, note) {
      nodes[u].state = s;
      if (note !== undefined) nodes[u].note = note;
    },
    getNode: (u) => nodes[u].state,
    setEdge(e, s) {
      if (e >= 0) edges[e] = s;
    },
    b,
    snap: () => ({ nodes: nodes.map((x) => ({ ...x })), edges: [...edges] }),
  };
}

export function makeSpace(
  values: SettingValues,
  extra: BuildExtra | undefined,
  weighted: boolean,
): SearchSpace {
  if (values.space === "graph") {
    const st = makeGraph(
      String(values.preset ?? "city"),
      Number(values.nodes ?? 12),
      Number(values.seed ?? 1),
      weighted,
    );
    const n = st.nodes.length;
    const src = Math.min(n - 1, Math.max(0, Number(values.src ?? 0)));
    let dst = Math.min(n - 1, Math.max(0, Number(values.dst ?? n - 1)));
    if (dst === src) dst = src === n - 1 ? 0 : n - 1;
    return graphSpace(st, src, dst);
  }
  const g =
    extra?.grid ??
    makeGrid(
      String(values.size ?? "medium"),
      String(values.maze ?? "maze"),
      Number(values.seed ?? 1),
    );
  return gridSpace(g);
}

/** Walk parent pointers from goal back to start. */
export function pathTo(parent: Int32Array, goal: number): number[] {
  const path: number[] = [];
  for (let v = goal; v !== -1; v = parent[v]) path.push(v);
  return path.reverse();
}
