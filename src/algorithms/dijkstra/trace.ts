import { MinHeap } from "../../engine/heap";
import type { BuildExtra, SettingValues } from "../../engine/module";
import { makeSpace } from "../../engine/space";
import { revealPath } from "../shared/searchSettings";

const fmt = (x: number) => (Number.isFinite(x) ? String(x) : "∞");

export function trace(values: SettingValues, extra?: BuildExtra) {
  const sp = makeSpace(values, extra, true);
  const { b } = sp;
  const dist = new Float64Array(sp.n).fill(Number.POSITIVE_INFINITY);
  const done = new Uint8Array(sp.n);
  const parent = new Int32Array(sp.n).fill(-1);
  const pe = new Int32Array(sp.n).fill(-1);
  const pq = new MinHeap<number>();
  let seq = 0;
  dist[sp.start] = 0;
  pq.push([0, seq++], sp.start);
  sp.setNode(sp.start, "frontier", "0");
  b.emit(sp.snap(), {
    kind: "init",
    anchor: "init",
    caption: `dist[${sp.name(sp.start)}] = 0, every other node ∞. Always settle the closest unsettled node next.`,
    focus: [sp.start],
  });

  let carry = 0;
  let found = false;
  while (pq.size) {
    const { k, v: u } = pq.pop()!;
    if (done[u] || k[0] > dist[u]) continue;
    done[u] = 1;
    sp.setNode(u, "special", fmt(dist[u]));
    if (pe[u] >= 0) sp.setEdge(pe[u], "visited");
    b.beginPhase(`Settle ${sp.name(u)} (dist ${fmt(dist[u])})`);
    b.emit(sp.snap(), {
      kind: "pop",
      anchor: "pop",
      caption: `Pop ${sp.name(u)}: the smallest tentative distance (${fmt(dist[u])}). It's now final.`,
      ops: { visits: 1, compares: carry },
      focus: [u],
    });
    carry = 0;
    if (u === sp.goal) {
      b.endPhase();
      sp.setNode(u, "visited");
      revealPath(sp, parent, pe, "found", (len) =>
        sp.weighted
          ? `Shortest path to ${sp.name(u)}: total cost ${fmt(dist[u])} over ${len} edges.`
          : `Shortest path to ${sp.name(u)}: ${len} steps.`,
      );
      found = true;
      break;
    }
    for (const { v, w, e } of sp.neighbors(u)) {
      carry++;
      if (done[v]) continue;
      const nd = dist[u] + w;
      if (nd < dist[v]) {
        const old = dist[v];
        if (pe[v] >= 0) sp.setEdge(pe[v], "idle");
        dist[v] = nd;
        parent[v] = u;
        pe[v] = e;
        pq.push([nd, seq++], v);
        sp.setNode(v, "frontier", fmt(nd));
        sp.setEdge(e, "active");
        b.emit(sp.snap(), {
          kind: "relax",
          anchor: "relax",
          caption: sp.weighted
            ? `Relax ${sp.name(u)} → ${sp.name(v)}: ${fmt(dist[u])} + ${w} = ${nd} < ${fmt(old)}, update.`
            : `Relax ${sp.name(v)}: distance ${nd} < ${fmt(old)}, update.`,
          ops: { compares: carry, writes: 1 },
          focus: [u, v],
        });
        carry = 0;
      }
    }
    sp.setNode(u, "visited");
    b.endPhase();
  }
  if (!found) {
    b.emit(sp.snap(), {
      kind: "missing",
      anchor: "missing",
      caption: `The priority queue is empty: the goal is unreachable.`,
      ops: { compares: carry },
    });
  }
  return b.build(found ? `Cost ${fmt(dist[sp.goal])}` : "Unreachable");
}
