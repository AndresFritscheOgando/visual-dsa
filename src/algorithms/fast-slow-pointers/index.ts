import type { AlgorithmModule } from "../../engine/module";
import { ENTRY_OPTIONS, trace } from "./trace";

export const fastSlowPointers: AlgorithmModule = {
  meta: {
    slug: "fast-slow-pointers",
    title: "Fast & slow pointers",
    family: "patterns",
    kind: "pattern",
    example: "detect a cycle in a linked list and find where it starts",
    stage: "linked",
    summary:
      "Move two pointers through a sequence at different speeds: the gap between them reveals loops, midpoints and cycle entries in O(1) space.",
    complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(1)" },
    properties: ["two pointers", "pointers", "cycle detection"],
    prerequisites: ["linked-list"],
    related: ["sliding-window"],
    order: 20,
  },
  settings: [
    { key: "length", label: "List length", kind: "int", min: 4, max: 20, default: 10 },
    {
      key: "entry",
      label: "Cycle entry",
      kind: "select",
      default: "3",
      options: ENTRY_OPTIONS,
    },
    { key: "seed", label: "Seed (values)", kind: "seed", default: 7 },
  ],
  anchors: ["init", "move", "meet", "no-cycle", "reset", "walk", "entry", "result"],
  build: (v) => trace(v),
};
