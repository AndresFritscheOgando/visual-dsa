import type { AlgorithmModule } from "../../engine/module";
import { MAX, trace } from "./trace";

export const binarySearch: AlgorithmModule = {
  meta: {
    slug: "binary-search",
    title: "Binary search",
    family: "searching",
    stage: "array",
    summary: "Find a value in a sorted array by halving the search range every step.",
    complexity: { best: "O(1)", average: "O(log n)", worst: "O(log n)", space: "O(1)" },
    properties: ["requires sorted input", "divide and conquer", "iterative"],
    prerequisites: [],
    related: ["bst", "insertion-sort"],
    order: 6,
  },
  settings: [
    { key: "size", label: "Size", kind: "int", min: 4, max: MAX, default: 31 },
    {
      key: "pattern",
      label: "Values",
      kind: "select",
      default: "generated",
      options: [
        { value: "generated", label: "Generated (sorted)" },
        { value: "custom", label: "Custom…" },
      ],
    },
    {
      key: "custom",
      label: "Your values",
      kind: "text",
      default: "3, 8, 15, 21, 34, 42, 57, 63, 71, 88",
      help: "Duplicates are removed and values are sorted for you.",
      when: { pattern: "custom" },
    },
    {
      key: "target",
      label: "Target",
      kind: "select",
      default: "present",
      options: [
        { value: "present", label: "A value in the array" },
        { value: "absent", label: "A missing value" },
        { value: "custom", label: "Choose…" },
      ],
    },
    {
      key: "value",
      label: "Target value",
      kind: "int",
      min: 1,
      max: 999,
      default: 42,
      when: { target: "custom" },
    },
    { key: "seed", label: "Seed", kind: "seed", default: 7 },
  ],
  anchors: ["init", "mid", "found", "right", "left", "missing"],
  build: (v) => trace(v),
};
