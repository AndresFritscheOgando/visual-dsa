import type { AlgorithmModule } from "../../engine/module";
import { searchSettings } from "../shared/searchSettings";
import { trace } from "./trace";

export const dijkstra: AlgorithmModule = {
  meta: {
    slug: "dijkstra",
    title: "Dijkstra's algorithm",
    family: "pathfinding",
    stage: "grid",
    summary:
      "Always settle the closest unsettled node next with a priority queue to find shortest weighted paths.",
    complexity: { best: "O(E log V)", average: "O(E log V)", worst: "O(E log V)", space: "O(V)" },
    properties: ["priority queue", "greedy", "non-negative weights", "shortest path"],
    prerequisites: ["bfs", "heap-sort"],
    related: ["a-star", "bfs"],
    order: 9,
    race: "pathfinding",
  },
  settings: searchSettings({ graph: true }).map((s) =>
    s.key === "space" && s.kind === "select" ? { ...s, default: "graph" } : s,
  ),
  anchors: ["init", "pop", "found", "relax", "missing"],
  build: (v, extra) => trace(v, extra),
};
