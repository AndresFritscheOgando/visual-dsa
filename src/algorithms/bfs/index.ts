import type { AlgorithmModule } from "../../engine/module";
import { searchSettings } from "../shared/searchSettings";
import { trace } from "./trace";

export const bfs: AlgorithmModule = {
  meta: {
    slug: "bfs",
    title: "Breadth-first search",
    family: "pathfinding",
    stage: "grid",
    summary:
      "Explore in rings of equal distance using a queue to find the fewest-edge path in unweighted graphs.",
    complexity: { best: "O(1)", average: "O(V + E)", worst: "O(V + E)", space: "O(V)" },
    properties: ["queue", "shortest path (unweighted)", "complete"],
    prerequisites: [],
    related: ["dfs", "dijkstra", "a-star"],
    order: 7,
    race: "pathfinding",
  },
  settings: searchSettings({ graph: true }),
  anchors: ["init", "dequeue", "found", "enqueue", "missing"],
  build: (v, extra) => trace(v, extra),
};
