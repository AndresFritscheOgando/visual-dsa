import type { AlgorithmModule } from "../../engine/module";
import { DEFAULT_OPS, trace } from "./trace";

export const lruCache: AlgorithmModule = {
  meta: {
    slug: "lru-cache",
    title: "LRU cache",
    family: "hashing",
    kind: "data structure",
    stage: "linked",
    summary:
      "A hash map plus a doubly linked list: find any key in O(1), move it to the front on use, and evict from the back when full.",
    complexity: { best: "O(1)", average: "O(1)", worst: "O(1)", space: "O(capacity)" },
    properties: ["hash map", "pointers", "cache eviction"],
    prerequisites: ["hash-table", "linked-list"],
    related: ["linked-list"],
    order: 22,
  },
  settings: [
    { key: "capacity", label: "Capacity", kind: "int", min: 2, max: 6, default: 3 },
    {
      key: "ops",
      label: "Operations",
      kind: "text",
      default: DEFAULT_OPS,
      placeholder: "put 1, put 2, get 1, put 3",
      help: "put key [value] / get key (keys 0–99).",
    },
  ],
  anchors: ["init", "lookup", "miss", "hit", "update", "unlink", "to-head", "evict", "insert"],
  build: (v) => trace(v),
};
