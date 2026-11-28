import type { AlgorithmModule } from "../../engine/module";
import { DEFAULT_OPS, trace } from "./trace";

export const trie: AlgorithmModule = {
  meta: {
    slug: "trie",
    title: "Trie",
    family: "trees",
    kind: "data structure",
    stage: "tree",
    summary:
      "A tree of letters: words that share a prefix share a path, so lookups cost the length of the word, not the number of words.",
    complexity: { best: "O(L)", average: "O(L)", worst: "O(L)", space: "O(total letters)" },
    properties: ["prefix search", "n-ary tree", "dynamic set"],
    prerequisites: ["bst"],
    related: ["hash-table"],
    order: 14,
  },
  settings: [
    {
      key: "ops",
      label: "Operations",
      kind: "text",
      default: DEFAULT_OPS,
      placeholder: "insert cat, search ca, prefix ca",
      help: "insert / search / prefix followed by a word (a–z, up to 10 letters, 12 operations).",
    },
  ],
  anchors: ["walk", "create", "mark-end", "dup", "missing", "found", "not-word", "prefix-yes"],
  build: (v) => trace(v),
};
