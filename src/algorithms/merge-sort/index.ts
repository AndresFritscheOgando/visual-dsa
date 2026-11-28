import type { AlgorithmModule } from "../../engine/module";
import { arraySettings } from "../shared/arraySettings";
import { MAX, trace } from "./trace";

export const mergeSort: AlgorithmModule = {
  meta: {
    slug: "merge-sort",
    title: "Merge sort",
    family: "sorting",
    stage: "array",
    summary:
      "Split the array in half until single values remain, then merge sorted halves back together.",
    complexity: { best: "O(n log n)", average: "O(n log n)", worst: "O(n log n)", space: "O(n)" },
    properties: ["stable", "divide and conquer", "recursive", "not in-place"],
    prerequisites: ["insertion-sort"],
    related: ["quick-sort", "heap-sort"],
    order: 3,
    race: "sorting",
  },
  settings: arraySettings(MAX, 16),
  anchors: ["call", "base", "split", "recurse", "compare", "take", "rest", "end"],
  build: (v) => trace(v),
};
