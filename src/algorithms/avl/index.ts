import type { AlgorithmModule } from "../../engine/module";
import { MIX, trace } from "./trace";

export const avl: AlgorithmModule = {
  meta: {
    slug: "avl",
    title: "AVL tree rotations",
    family: "trees",
    stage: "tree",
    summary:
      "A self-balancing BST: after each insert, rotations restore balance so height stays O(log n).",
    complexity: { best: "O(log n)", average: "O(log n)", worst: "O(log n)", space: "O(n)" },
    properties: ["self-balancing", "rotations", "height-balanced"],
    prerequisites: ["bst"],
    related: ["bst", "heap-sort"],
    order: 12,
  },
  settings: [
    {
      key: "preset",
      label: "Insert sequence",
      kind: "select",
      default: "mix",
      options: [
        { value: "mix", label: "All four rotation cases" },
        { value: "ascending", label: "Ascending (worst case for a plain BST)" },
        { value: "random", label: "Random (seeded)" },
        { value: "custom", label: "Custom…" },
      ],
    },
    {
      key: "size",
      label: "Count",
      kind: "int",
      min: 3,
      max: 20,
      default: 10,
      when: { preset: "ascending" },
    },
    {
      key: "custom",
      label: "Values to insert",
      kind: "text",
      default: MIX,
      when: { preset: "custom" },
    },
    { key: "seed", label: "Seed", kind: "seed", default: 7, when: { preset: "random" } },
  ],
  anchors: ["attach", "go", "height", "rotate-right", "rotate-left", "rotate-lr", "rotate-rl"],
  build: (v) => trace(v),
};
