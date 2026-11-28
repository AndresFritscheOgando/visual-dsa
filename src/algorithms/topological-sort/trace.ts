import { TraceBuilder } from "../../engine/builder";
import { makeDag } from "../../engine/dags";
import type { SettingValues } from "../../engine/module";
import type { GraphSnapshot, GraphStatic, VisualState } from "../../engine/types";

/** Kahn's algorithm: repeatedly take a node with no unmet prerequisites. */
export function trace(values: SettingValues) {
  const st = makeDag(
    String(values.preset ?? "courses"),
    Number(values.nodes ?? 10),
    Number(values.seed ?? 1),
  );
  const n = st.nodes.length;
  const name = (u: number) => st.nodes[u].label;
  const out: number[][] = Array.from({ length: n }, () => []);
  st.edges.forEach((e, i) => {
    out[e.u].push(i);
  });

  const nodes: { state: VisualState; note: string }[] = st.nodes.map(() => ({
    state: "idle",
    note: "",
  }));
  const edges: VisualState[] = st.edges.map(() => "idle");
  const indeg = new Array<number>(n).fill(0);
  const counted = new Array<boolean>(n).fill(false);
  const queue: number[] = [];
  const order: number[] = [];
  const b = new TraceBuilder<GraphSnapshot, GraphStatic>("graph", st);
  const snap = (): GraphSnapshot => ({
    nodes: nodes.map((x) => ({ ...x })),
    edges: [...edges],
    badges: indeg.map((d, i) => (counted[i] ? String(d) : "")),
    output: [...order],
    queue: [...queue],
  });

  b.emit(snap(), {
    kind: "start",
    anchor: "count",
    caption: `${n} tasks, ${st.edges.length} arrows: an arrow u → v means u must come before v. Kahn's algorithm first counts each node's incoming arrows (its in-degree).`,
  });

  b.phase("Count in-degrees", () => {
    for (let i = 0; i < n; i++) counted[i] = true;
    st.edges.forEach((e, i) => {
      indeg[e.v]++;
      edges[i] = "active";
      nodes[e.v].state = "active";
      b.emit(snap(), {
        kind: "count",
        anchor: "count",
        caption: `${name(e.u)} → ${name(e.v)}: ${name(e.v)} has one more prerequisite (in-degree ${indeg[e.v]}).`,
        ops: { writes: 1 },
        focus: [e.u, e.v],
      });
      edges[i] = "idle";
      nodes[e.v].state = "idle";
    });
    const free: number[] = [];
    for (let u = 0; u < n; u++) {
      if (indeg[u] === 0) {
        queue.push(u);
        nodes[u].state = "frontier";
        free.push(u);
      }
    }
    b.emit(snap(), {
      kind: "seed",
      anchor: "seed-queue",
      caption: free.length
        ? `Nodes with in-degree 0 have nothing left to wait for: queue ${free.map(name).join(", ")}.`
        : "No node has in-degree 0: every node waits on another, so no order can exist.",
      ops: { compares: n },
      focus: free,
    });
  });

  while (queue.length) {
    const u = queue[0];
    b.beginPhase(`Process ${name(u)}`);
    nodes[u].state = "special";
    b.emit(snap(), {
      kind: "dequeue",
      anchor: "dequeue",
      caption: `Dequeue ${name(u)}: all its prerequisites are done, so it can go next.`,
      ops: { visits: 1 },
      focus: [u],
    });
    queue.shift();
    order.push(u);
    nodes[u].note = `#${order.length}`;
    b.emit(snap(), {
      kind: "emit",
      anchor: "dequeue",
      caption: `Append ${name(u)} to the order (position ${order.length}).`,
      ops: { writes: 1 },
      focus: [u],
    });
    for (const ei of out[u]) {
      const v = st.edges[ei].v;
      indeg[v]--;
      edges[ei] = "visited";
      const ready = indeg[v] === 0;
      if (ready) {
        queue.push(v);
        nodes[v].state = "frontier";
      } else nodes[v].state = "active";
      b.emit(snap(), {
        kind: ready ? "ready" : "relax",
        anchor: ready ? "ready" : "relax",
        caption: ready
          ? `Remove ${name(u)} → ${name(v)}: ${name(v)} drops to in-degree 0 and joins the queue.`
          : `Remove ${name(u)} → ${name(v)}: ${name(v)} still waits on ${indeg[v]} more.`,
        ops: { writes: 1, compares: 1 },
        focus: [u, v],
      });
      if (!ready) nodes[v].state = "idle";
    }
    nodes[u].state = "done";
    b.endPhase();
  }

  const left = Array.from({ length: n }, (_, i) => i).filter((i) => !order.includes(i));
  if (left.length === 0) {
    b.phase("Result", () => {
      b.emit(snap(), {
        kind: "result",
        anchor: "result",
        caption: `Every node was placed: ${order.map(name).join(" → ")}. Each arrow points forward in this order.`,
        focus: order,
      });
    });
    return b.build(`Order: ${order.map(name).join(" ")}`);
  }

  // Name one cycle among the leftovers: every leftover node has a leftover prerequisite.
  const cycle = findCycle(st, left);
  b.phase("Cycle found", () => {
    for (const u of left) nodes[u].state = "rejected";
    st.edges.forEach((e, i) => {
      if (left.includes(e.u) && left.includes(e.v)) edges[i] = "rejected";
    });
    b.emit(snap(), {
      kind: "cycle",
      anchor: "cycle",
      caption: `The queue is empty but ${left.length} node${left.length > 1 ? "s were" : " was"} never freed: ${left.map(name).join(", ")}. They wait on each other around the cycle ${cycle.map(name).join(" → ")}, so no valid order exists.`,
      focus: left,
    });
  });
  return b.build("Cycle: no order");
}

/** Walk backwards through leftover prerequisites until a node repeats. */
export function findCycle(st: GraphStatic, left: number[]): number[] {
  const inLeft = new Set(left);
  const path: number[] = [];
  const pos = new Map<number, number>();
  let u = left[0];
  while (!pos.has(u)) {
    pos.set(u, path.length);
    path.push(u);
    const pre = st.edges.find((e) => e.v === u && inLeft.has(e.u));
    if (!pre) return [u];
    u = pre.u;
  }
  const cyc = path.slice(pos.get(u)).reverse();
  return [...cyc, cyc[0]];
}
