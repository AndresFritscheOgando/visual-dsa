import type { AlgorithmModule } from "../../engine/module";
import { DEFAULT_OPS, trace } from "./trace";

export const hashTable: AlgorithmModule = {
  meta: {
    slug: "hash-table",
    title: "Hash table",
    family: "hashing",
    kind: "data structure",
    stage: "bucket",
    summary:
      "Hash a key to pick its bucket directly, keep colliding keys in a short chain, and double the table before chains get long.",
    complexity: { best: "O(1)", average: "O(1)", worst: "O(n)", space: "O(n)" },
    properties: ["hash map", "separate chaining", "amortised O(1)", "dynamic set"],
    prerequisites: [],
    related: ["lru-cache", "trie"],
    order: 21,
  },
  settings: [
    {
      key: "ops",
      label: "Operations",
      kind: "text",
      default: DEFAULT_OPS,
      placeholder: "put apple 3, get apple, delete apple",
      help: "put key value / get key / delete key (keys a–z and 0–9, up to 24 entries).",
    },
    {
      key: "capacity",
      label: "Initial capacity",
      kind: "select",
      default: "4",
      options: [
        { value: "4", label: "4 buckets" },
        { value: "8", label: "8 buckets" },
      ],
    },
    {
      key: "threshold",
      label: "Resize threshold",
      kind: "select",
      default: "0.75",
      options: [
        { value: "0.75", label: "Load factor 0.75" },
        { value: "off", label: "Off (never resize)" },
      ],
    },
  ],
  anchors: [
    "hash",
    "probe",
    "chain",
    "update",
    "insert",
    "found",
    "missing",
    "remove",
    "resize",
    "rehash",
  ],
  build: (v) => trace(v),
};
