import type { AlgorithmModule } from "../../engine/module";
import { DEFAULT_ITEMS, MAX_CAPACITY, trace } from "./trace";

export const knapsack: AlgorithmModule = {
  meta: {
    slug: "knapsack",
    title: "0/1 knapsack",
    family: "dp",
    stage: "table",
    summary:
      "Pick items to maximise value under a weight limit: every cell weighs skipping an item against taking it.",
    complexity: { best: "O(n·W)", average: "O(n·W)", worst: "O(n·W)", space: "O(n·W)" },
    properties: ["dynamic programming", "tabulation", "traceback", "optimisation"],
    prerequisites: ["lcs"],
    related: ["lcs"],
    order: 16,
  },
  settings: [
    {
      key: "items",
      label: "Items (weight:value)",
      kind: "text",
      default: DEFAULT_ITEMS,
      placeholder: "1:1, 3:4, 4:5, 5:7",
      help: "Up to 8 items; weights 1–15, values 1–99.",
    },
    { key: "capacity", label: "Capacity", kind: "int", min: 1, max: MAX_CAPACITY, default: 7 },
  ],
  anchors: ["base", "no-fit", "choose", "traceback", "result"],
  build: (v) => trace(v),
};
