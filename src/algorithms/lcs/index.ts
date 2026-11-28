import type { AlgorithmModule } from "../../engine/module";
import { trace } from "./trace";

export const lcs: AlgorithmModule = {
  meta: {
    slug: "lcs",
    title: "Longest common subsequence",
    family: "dp",
    stage: "table",
    summary:
      "Fill a table of answers for every pair of prefixes, each cell built from up to three neighbours, then trace the answer back.",
    complexity: { best: "O(n·m)", average: "O(n·m)", worst: "O(n·m)", space: "O(n·m)" },
    properties: ["dynamic programming", "tabulation", "traceback"],
    prerequisites: [],
    related: ["knapsack"],
    order: 15,
  },
  settings: [
    {
      key: "a",
      label: "String A",
      kind: "text",
      default: "ABCBDAB",
      placeholder: "ABCBDAB",
      help: "Up to 12 characters (spaces are ignored).",
    },
    {
      key: "b",
      label: "String B",
      kind: "text",
      default: "BDCABA",
      placeholder: "BDCABA",
      help: "Up to 12 characters.",
    },
  ],
  anchors: ["base", "match", "skip", "traceback", "result"],
  build: (v) => trace(v),
};
