import type { AlgorithmModule } from "../../engine/module";
import { trace } from "./trace";

export const slidingWindow: AlgorithmModule = {
  meta: {
    slug: "sliding-window",
    title: "Sliding window",
    family: "patterns",
    kind: "pattern",
    example: "longest substring without repeating characters",
    stage: "string",
    summary:
      "Keep a window over a sequence that grows on one side and shrinks on the other, so each element is handled at most twice.",
    complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(alphabet)" },
    properties: ["two pointers", "hash map", "linear time"],
    prerequisites: ["hash-table"],
    related: ["kmp", "fast-slow-pointers"],
    order: 18,
  },
  settings: [
    {
      key: "text",
      label: "Text",
      kind: "text",
      default: "abcabcbbpwwkew",
      placeholder: "abcabcbbpwwkew",
      help: "Up to 40 characters (spaces are ignored).",
    },
  ],
  anchors: ["init", "expand", "repeat", "shrink", "record", "best", "result"],
  build: (v) => trace(v),
};
