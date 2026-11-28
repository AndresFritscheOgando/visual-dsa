import type { AlgorithmModule } from "../../engine/module";
import { arraySettings } from "../shared/arraySettings";
import { MAX, trace } from "./trace";

export const heapSort: AlgorithmModule = {
  meta: {
    slug: "heap-sort",
    title: "Heap sort",
    family: "sorting",
    stage: "array",
    summary:
      "Turn the array into a max-heap, then repeatedly move the root (the maximum) to the end.",
    complexity: { best: "O(n log n)", average: "O(n log n)", worst: "O(n log n)", space: "O(1)" },
    properties: ["in-place", "unstable", "binary heap"],
    prerequisites: ["bst"],
    related: ["quick-sort", "merge-sort"],
    order: 5,
    race: "sorting",
  },
  settings: arraySettings(MAX, 15),
  anchors: ["build", "compare", "settled", "swap", "extract", "restore", "end"],
  build: (v) => trace(v),
};
