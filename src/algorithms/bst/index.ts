import type { AlgorithmModule } from "../../engine/module";
import { PRESETS, trace } from "./trace";

export const bst: AlgorithmModule = {
  meta: {
    slug: "bst",
    title: "Binary search tree",
    family: "trees",
    stage: "tree",
    summary:
      "Insert, search and delete in a tree where everything left is smaller and everything right is larger.",
    complexity: { best: "O(log n)", average: "O(log n)", worst: "O(n)", space: "O(n)" },
    properties: ["ordered", "recursive", "dynamic set"],
    prerequisites: ["binary-search"],
    related: ["avl", "heap-sort", "dfs"],
    order: 11,
  },
  settings: [
    {
      key: "preset",
      label: "Operations",
      kind: "select",
      default: "classic",
      options: [
        { value: "classic", label: "Classic (all delete cases)" },
        { value: "degenerate", label: "Sorted inserts (degenerate)" },
        { value: "random", label: "Random (seeded)" },
        { value: "custom", label: "Custom…" },
      ],
    },
    {
      key: "ops",
      label: "Your operations",
      kind: "text",
      default: PRESETS.classic,
      placeholder: "i 50, i 30, s 30, d 50",
      help: "i = insert, s = search, d = delete (comma-separated).",
      when: { preset: "custom" },
    },
    { key: "seed", label: "Seed", kind: "seed", default: 7, when: { preset: "random" } },
  ],
  anchors: [
    "attach",
    "insert-go",
    "dup",
    "search-go",
    "found",
    "missing",
    "delete-go",
    "unlink",
    "successor",
  ],
  build: (v) => trace(v),
};
