import type { BuildExtra, SettingValues } from "../../engine/module";
import { makeSpace } from "../../engine/space";
import { revealPath } from "../shared/searchSettings";

export function trace(values: SettingValues, extra?: BuildExtra) {
  const sp = makeSpace(values, extra, false);
  const { b } = sp;
  const visited = new Uint8Array(sp.n);
  const parent = new Int32Array(sp.n).fill(-1);
  const pe = new Int32Array(sp.n).fill(-1);
  let order = 0;
  let carry = 0;
  let afterBacktrack = true;

  const dfs = (u: number): boolean => {
    if (afterBacktrack) {
      if (order > 0) b.endPhase();
      b.beginPhase(
        order === 0 ? `Dive from ${sp.name(u)}` : `Dive again from ${sp.name(parent[u])}`,
      );
      afterBacktrack = false;
    }
    b.push(`dfs(${sp.name(u)})`);
    visited[u] = 1;
    order++;
    sp.setNode(u, "special", `#${order}`);
    if (pe[u] >= 0) sp.setEdge(pe[u], "active");
    b.emit(sp.snap(), {
      kind: "visit",
      anchor: "visit",
      caption:
        order === 1
          ? `Visit ${sp.name(u)} first. DFS always goes deeper before trying siblings.`
          : `Visit ${sp.name(u)} (#${order}) — keep diving.`,
      ops: { visits: 1, compares: carry },
      focus: [u],
    });
    carry = 0;
    if (u === sp.goal) {
      b.emit(sp.snap(), {
        kind: "found",
        anchor: "found",
        caption: `Reached the goal ${sp.name(u)} after visiting ${order} nodes.`,
        focus: [u],
      });
      b.pop();
      return true;
    }
    sp.setNode(u, "frontier");
    for (const { v, e } of sp.neighbors(u)) {
      carry++;
      if (visited[v]) continue;
      parent[v] = u;
      pe[v] = e;
      if (dfs(v)) {
        b.pop();
        return true;
      }
      sp.setNode(u, "frontier");
    }
    sp.setNode(u, "rejected");
    if (pe[u] >= 0) sp.setEdge(pe[u], "rejected");
    b.emit(sp.snap(), {
      kind: "backtrack",
      anchor: "backtrack",
      caption: `Dead end at ${sp.name(u)} — every neighbour is visited. Backtrack.`,
      ops: { compares: carry },
      focus: [u],
    });
    carry = 0;
    afterBacktrack = true;
    b.pop();
    return false;
  };

  const ok = dfs(sp.start);
  b.endPhase();
  if (ok) {
    revealPath(
      sp,
      parent,
      pe,
      "found",
      (len) =>
        `Path found with ${len} steps — DFS finds *a* path, not necessarily the shortest one.`,
    );
  } else {
    b.emit(sp.snap(), {
      kind: "missing",
      anchor: "missing",
      caption: `DFS exhausted everything reachable from the start: the goal is unreachable.`,
    });
  }
  return b.build(ok ? "Path found" : "Unreachable");
}
