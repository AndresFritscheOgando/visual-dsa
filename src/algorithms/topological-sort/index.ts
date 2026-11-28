import { DAG_OPTIONS } from "../../engine/dags";
import type { AlgorithmModule } from "../../engine/module";
import { trace } from "./trace";

export const topologicalSort: AlgorithmModule = {
  meta: {
    slug: "topological-sort",
    title: "Topological sort",
    family: "graphs",
    stage: "graph",
    summary:
      "Order tasks so every prerequisite comes first, by repeatedly taking a node nothing is still waiting on.",
    complexity: { best: "O(V + E)", average: "O(V + E)", worst: "O(V + E)", space: "O(V)" },
    properties: ["queue", "directed graph", "cycle detection"],
    prerequisites: ["bfs"],
    related: ["dfs"],
    order: 13,
  },
  settings: [
    {
      key: "preset",
      label: "Graph",
      kind: "select",
      default: "courses",
      options: DAG_OPTIONS,
    },
    {
      key: "nodes",
      label: "Nodes",
      kind: "int",
      min: 5,
      max: 20,
      default: 10,
      when: { preset: "generated" },
    },
    { key: "seed", label: "Seed", kind: "seed", default: 7, when: { preset: "generated" } },
  ],
  anchors: ["count", "seed-queue", "dequeue", "relax", "ready", "result", "cycle"],
  build: (v) => trace(v),
};
