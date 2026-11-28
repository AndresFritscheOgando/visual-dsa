import type { AlgorithmModule } from "../../engine/module";
import { trace } from "./trace";

export const kmp: AlgorithmModule = {
  meta: {
    slug: "kmp",
    title: "KMP string matching",
    family: "strings",
    stage: "string",
    summary:
      "Find a pattern in a text without ever moving backwards: a failure table tells the pattern how far it can jump on a mismatch.",
    complexity: { best: "O(n + m)", average: "O(n + m)", worst: "O(n + m)", space: "O(m)" },
    properties: ["string matching", "failure table", "linear time"],
    prerequisites: [],
    related: ["sliding-window"],
    order: 17,
  },
  settings: [
    {
      key: "text",
      label: "Text",
      kind: "text",
      default: "ABABDABACDABABCABAB",
      placeholder: "ABABDABACDABABCABAB",
      help: "Up to 40 characters (spaces are ignored).",
    },
    {
      key: "pattern",
      label: "Pattern",
      kind: "text",
      default: "ABABCABAB",
      placeholder: "ABABCABAB",
      help: "Up to 12 characters.",
    },
  ],
  anchors: [
    "lps-init",
    "lps-match",
    "lps-fallback",
    "lps-zero",
    "match",
    "found",
    "shift",
    "advance",
    "result",
  ],
  build: (v) => trace(v),
};
