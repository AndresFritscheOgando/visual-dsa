import { MinHeap } from "../../engine/heap";
import type { BuildExtra, SettingValues } from "../../engine/module";
import { makeSpace } from "../../engine/space";
import { revealPath } from "../shared/searchSettings";

const H_NAME: Record<string, string> = {
  manhattan: "Manhattan distance",
  euclidean: "straight-line distance",
  zero: "h = 0 (plain Dijkstra)",
  greedy: "5 × Manhattan (greedy, not admissible)",
};

export function trace(values: SettingValues, extra?: BuildExtra) {
  const sp = makeSpace({ ...values, space: "grid" }, extra, false);
  const { b } = sp;
  const hk = String(values.heuristic ?? "manhattan");
  const h = (u: number) => sp.heuristic(u, hk);
  const g = new Float64Array(sp.n).fill(Number.POSITIVE_INFINITY);
  const closed = new Uint8Array(sp.n);
  const parent = new Int32Array(sp.n).fill(-1);
  const pe = new Int32Array(sp.n).fill(-1);
  const open = new MinHeap<number>();
  g[sp.start] = 0;
  open.push([h(sp.start), h(sp.start)], sp.start);
  sp.setNode(sp.start, "frontier");
  b.emit(sp.snap(), {
    kind: "init",
    anchor: "init",
    caption: `A* ranks cells by f = g + h: g = steps taken so far, h = ${H_NAME[hk] ?? hk} to the goal.`,
    focus: [sp.start, sp.goal],
  });

  let carry = 0;
  let found = false;
  let phaseF = -1;
  let expansions = 0;
  while (open.size) {
    const { v: u } = open.pop()!;
    if (closed[u]) continue;
    closed[u] = 1;
    expansions++;
    const f = g[u] + h(u);
    const band = Math.floor(f);
    if (band !== phaseF) {
      if (phaseF >= 0) b.endPhase();
      phaseF = band;
      b.beginPhase(`Explore f ≈ ${band}`);
    }
    sp.setNode(u, "special");
    b.emit(sp.snap(), {
      kind: "pop",
      anchor: "pop",
      caption: `Expand ${sp.name(u)}: f = ${g[u]} + ${round(h(u))} = ${round(f)}, the most promising open cell.`,
      ops: { visits: 1, compares: carry },
      focus: [u],
    });
    carry = 0;
    if (u === sp.goal) {
      b.endPhase();
      sp.setNode(u, "visited");
      revealPath(
        sp,
        parent,
        pe,
        "found",
        (len) =>
          `Goal reached: path of ${len} steps after expanding only ${expansions} cells.${hk === "greedy" ? " (Greedy h may not give the shortest path.)" : ""}`,
      );
      found = true;
      break;
    }
    const updated: number[] = [];
    for (const { v } of sp.neighbors(u)) {
      carry++;
      if (closed[v]) continue;
      const ng = g[u] + 1;
      if (ng < g[v]) {
        g[v] = ng;
        parent[v] = u;
        open.push([ng + h(v), h(v)], v);
        sp.setNode(v, "frontier");
        updated.push(v);
      }
    }
    if (updated.length) {
      b.emit(sp.snap(), {
        kind: "relax",
        anchor: "relax",
        caption: `Open ${updated.length} neighbour${updated.length > 1 ? "s" : ""} with g = ${g[u] + 1}.`,
        ops: { compares: carry, writes: updated.length },
        focus: [u, ...updated],
      });
      carry = 0;
    }
    sp.setNode(u, "visited");
  }
  if (!found) {
    if (phaseF >= 0) b.endPhase();
    b.emit(sp.snap(), {
      kind: "missing",
      anchor: "missing",
      caption: `The open set is empty: no path exists.`,
      ops: { compares: carry },
    });
  }
  return b.build(found ? `Length ${g[sp.goal]}` : "Unreachable");
}

const round = (x: number) => Math.round(x * 10) / 10;
