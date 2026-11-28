import type { AlgorithmModule } from "../../engine/module";
import { searchSettings } from "../shared/searchSettings";
import { trace } from "./trace";

export const aStar: AlgorithmModule = {
  meta: {
    slug: "a-star",
    title: "A* search",
    family: "pathfinding",
    stage: "grid",
    summary:
      "Dijkstra plus a heuristic: expand the cell with the lowest f = g + h and head straight for the goal.",
    complexity: { best: "O(d)", average: "depends on h", worst: "O(E log V)", space: "O(V)" },
    properties: ["priority queue", "heuristic", "optimal with admissible h"],
    prerequisites: ["dijkstra"],
    related: ["dijkstra", "bfs"],
    order: 10,
    race: "pathfinding",
  },
  settings: searchSettings({
    graph: false,
    extra: [
      {
        key: "heuristic",
        label: "Heuristic h",
        kind: "select",
        default: "manhattan",
        options: [
          { value: "manhattan", label: "Manhattan" },
          { value: "euclidean", label: "Euclidean" },
          { value: "zero", label: "Zero (= Dijkstra)" },
          { value: "greedy", label: "5 × Manhattan (greedy)" },
        ],
      },
    ],
  }),
  anchors: ["init", "pop", "found", "relax", "missing"],
  build: (v, extra) => trace(v, extra),
};
