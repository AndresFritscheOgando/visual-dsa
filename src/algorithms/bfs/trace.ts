import type { BuildExtra, SettingValues } from "../../engine/module";
import { makeSpace } from "../../engine/space";
import { revealPath } from "../shared/searchSettings";

export function trace(values: SettingValues, extra?: BuildExtra) {
  const sp = makeSpace(values, extra, false);
  const { b } = sp;
  const dist = new Int32Array(sp.n).fill(-1);
  const parent = new Int32Array(sp.n).fill(-1);
  const pe = new Int32Array(sp.n).fill(-1);
  const queue = [sp.start];
  let head = 0;
  dist[sp.start] = 0;
  sp.setNode(sp.start, "frontier", "0");
  b.emit(sp.snap(), {
    kind: "init",
    anchor: "init",
    caption: `Start at ${sp.name(sp.start)} with distance 0 and put it in the queue. BFS explores in rings of equal distance.`,
    focus: [sp.start],
  });

  let layer = -1;
  let carry = 0;
  let found = false;
  while (head < queue.length) {
    const u = queue[head++];
    if (dist[u] !== layer) {
      if (layer >= 0) b.endPhase();
      layer = dist[u];
      b.beginPhase(`Distance ${layer}`);
    }
    sp.setNode(u, "special");
    if (pe[u] >= 0) sp.setEdge(pe[u], "visited");
    b.emit(sp.snap(), {
      kind: "dequeue",
      anchor: "dequeue",
      caption: `Dequeue ${sp.name(u)} — the oldest entry, at distance ${dist[u]}.`,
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
          `Goal reached at distance ${len}. BFS reaches every node by the fewest edges, so this path is shortest.`,
      );
      found = true;
      break;
    }
    const added: number[] = [];
    for (const { v, e } of sp.neighbors(u)) {
      carry++;
      if (dist[v] >= 0) continue;
      dist[v] = dist[u] + 1;
      parent[v] = u;
      pe[v] = e;
      queue.push(v);
      sp.setNode(v, "frontier", String(dist[v]));
      sp.setEdge(e, "active");
      added.push(v);
    }
    if (added.length) {
      b.emit(sp.snap(), {
        kind: "enqueue",
        anchor: "enqueue",
        caption: `Enqueue ${added.length} new neighbour${added.length > 1 ? "s" : ""} of ${sp.name(u)} at distance ${dist[u] + 1}.`,
        ops: { compares: carry },
        focus: [u, ...added],
      });
      carry = 0;
    }
    sp.setNode(u, "visited");
  }
  if (!found) {
    if (layer >= 0) b.endPhase();
    b.emit(sp.snap(), {
      kind: "missing",
      anchor: "missing",
      caption: `The queue is empty and the goal was never reached — it's unreachable from the start.`,
      ops: { compares: carry },
    });
  }
  return b.build(found ? `Distance ${dist[sp.goal]}` : "Unreachable");
}
