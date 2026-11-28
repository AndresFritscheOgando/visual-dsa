import type { AlgorithmModule } from "../../engine/module";
import { DEFAULT_OPS, trace } from "./trace";

export const linkedList: AlgorithmModule = {
  meta: {
    slug: "linked-list",
    title: "Linked list",
    family: "lists",
    kind: "data structure",
    stage: "linked",
    summary:
      "Nodes joined by next pointers: inserting or deleting is a couple of re-pointed links, but reaching a position means walking there.",
    complexity: { best: "O(1)", average: "O(n)", worst: "O(n)", space: "O(n)" },
    properties: ["pointers", "dynamic set", "in-place reverse"],
    prerequisites: [],
    related: ["fast-slow-pointers", "lru-cache"],
    order: 19,
  },
  settings: [
    {
      key: "ops",
      label: "Operations",
      kind: "text",
      default: DEFAULT_OPS,
      placeholder: "append 4, prepend 2, insert 6 at 1, delete 4, find 6, reverse",
      help: "append / prepend / insert v at i / delete / find / reverse (up to 12 nodes).",
    },
  ],
  anchors: [
    "start",
    "walk",
    "link-head",
    "create",
    "link",
    "found",
    "unlink",
    "missing",
    "reverse-start",
    "save-next",
    "flip",
    "advance",
    "reverse-done",
  ],
  build: (v) => trace(v),
};
