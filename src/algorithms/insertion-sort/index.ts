import type { AlgorithmModule } from "../../engine/module";
import { arraySettings } from "../shared/arraySettings";
import { MAX, trace } from "./trace";

export const insertionSort: AlgorithmModule = {
  meta: {
    slug: "insertion-sort",
    title: "Insertion sort",
    family: "sorting",
    stage: "array",
    summary:
      "Grow a sorted prefix one value at a time by shifting larger values right and dropping the key in.",
    complexity: { best: "O(n)", average: "O(n²)", worst: "O(n²)", space: "O(1)" },
    properties: ["in-place", "stable", "adaptive", "online"],
    prerequisites: ["bubble-sort"],
    related: ["merge-sort", "binary-search"],
    order: 2,
    race: "sorting",
  },
  settings: arraySettings(MAX, 14),
  anchors: ["pick", "compare", "shift", "insert", "end"],
  build: (v) => trace(v),
};
