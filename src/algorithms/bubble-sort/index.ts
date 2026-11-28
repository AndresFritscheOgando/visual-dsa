import type { AlgorithmModule } from "../../engine/module";
import { arraySettings } from "../shared/arraySettings";
import { MAX, trace } from "./trace";

export const bubbleSort: AlgorithmModule = {
  meta: {
    slug: "bubble-sort",
    title: "Bubble sort",
    family: "sorting",
    stage: "array",
    summary:
      "Repeatedly compare neighbours and swap them, so the largest values bubble to the end.",
    complexity: { best: "O(n)", average: "O(n²)", worst: "O(n²)", space: "O(1)" },
    properties: ["in-place", "stable", "adaptive"],
    prerequisites: [],
    related: ["insertion-sort", "quick-sort"],
    order: 1,
    race: "sorting",
  },
  settings: arraySettings(MAX, 12),
  anchors: ["pass", "compare", "swap", "early", "settle", "end"],
  build: (v) => trace(v),
};
