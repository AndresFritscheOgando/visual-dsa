import type { AlgorithmModule } from "../../engine/module";
import { arraySettings } from "../shared/arraySettings";
import { MAX, trace } from "./trace";

export const quickSort: AlgorithmModule = {
  meta: {
    slug: "quick-sort",
    title: "Quicksort",
    family: "sorting",
    stage: "array",
    summary:
      "Divide and conquer: pick a pivot, partition smaller values left and larger right, then recurse.",
    complexity: { best: "O(n log n)", average: "O(n log n)", worst: "O(n²)", space: "O(log n)" },
    properties: ["in-place", "unstable", "divide and conquer", "recursive"],
    prerequisites: ["insertion-sort"],
    related: ["merge-sort", "heap-sort"],
    order: 4,
    race: "sorting",
  },
  settings: arraySettings(MAX, 24, [
    {
      key: "pivot",
      label: "Pivot strategy",
      kind: "select",
      default: "middle",
      options: [
        { value: "middle", label: "Middle element" },
        { value: "last", label: "Last element" },
        { value: "first", label: "First element" },
        { value: "random", label: "Random" },
        { value: "median3", label: "Median of three" },
      ],
    },
  ]),
  anchors: ["call", "base", "pivot", "compare", "swap", "place", "recurse", "end"],
  build: (v) => trace(v),
};
