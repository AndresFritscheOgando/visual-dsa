import type { AlgorithmModule } from "../../engine/module";
import { searchSettings } from "../shared/searchSettings";
import { trace } from "./trace";

export const dfs: AlgorithmModule = {
  meta: {
    slug: "dfs",
    title: "Depth-first search",
    family: "pathfinding",
    stage: "grid",
    summary:
      "Dive as deep as possible along one branch, backtracking at dead ends: recursion made visible.",
    complexity: { best: "O(1)", average: "O(V + E)", worst: "O(V + E)", space: "O(V)" },
    properties: ["stack / recursion", "not shortest path", "backtracking"],
    prerequisites: ["bfs"],
    related: ["bfs", "bst"],
    order: 8,
    race: "pathfinding",
  },
  settings: searchSettings({ graph: true }),
  anchors: ["visit", "found", "backtrack", "missing"],
  build: (v, extra) => trace(v, extra),
};
