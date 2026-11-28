import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ALGORITHMS } from "../../src/algorithms/registry";
import { languageOfFile, parseCode } from "../../src/engine/code";
import { defaultValues, FAMILIES } from "../../src/engine/module";
import type { AnyTrace, ArraySnapshot } from "../../src/engine/types";

const ROOT = join(import.meta.dirname, "../..");
const slugs = new Set(ALGORITHMS.map((m) => m.meta.slug));

const MetaSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(2),
  family: z.enum(FAMILIES as [string, ...string[]]),
  kind: z.enum(["algorithm", "data structure", "pattern"]).optional(),
  example: z.string().min(10).optional(),
  stage: z.enum(["array", "grid", "graph", "tree", "table", "linked", "bucket", "string"]),
  summary: z.string().min(30).max(200),
  complexity: z.object({
    best: z.string(),
    average: z.string(),
    worst: z.string(),
    space: z.string(),
  }),
  properties: z.array(z.string()).min(1),
  prerequisites: z.array(z.string()),
  related: z.array(z.string()),
  order: z.number(),
  race: z.enum(["sorting", "pathfinding"]).optional(),
});

/** Extra settings per algorithm so every declared anchor gets emitted. */
const EXTRA_VARIANTS: Record<string, Record<string, string | number>[]> = {
  "topological-sort": [
    { preset: "cyclic" },
    { preset: "build" },
    { preset: "generated", nodes: 14 },
  ],
  trie: [{ ops: "insert ab, insert ab, search x, prefix ax, search a, prefix a" }],
  lcs: [{ a: "AAAA", b: "BBB" }],
  knapsack: [{ items: "9:9, 2:3", capacity: 4 }],
  kmp: [
    { text: "AAAAAB", pattern: "AAB" },
    { text: "XYZ", pattern: "Q" },
  ],
  "linked-list": [{ ops: "find 99, delete 42, append 1, reverse, insert 3 at 0, insert 4 at 9" }],
  "fast-slow-pointers": [{ entry: "none" }, { entry: "0", length: 5 }, { entry: "19", length: 20 }],
  "hash-table": [
    { ops: "put a 1, put a 2, delete zz, get q" },
    { threshold: "off", capacity: "8" },
  ],
  "lru-cache": [{ ops: "put 1, get 1, put 1 5, put 2, put 3, put 4, get 9", capacity: 2 }],
};

function checkTraceShape(trace: AnyTrace, anchors: readonly string[]) {
  expect(trace.steps.length).toBeGreaterThan(1);
  let prevTick = -1;
  for (const s of trace.steps) {
    expect(anchors).toContain(s.anchor);
    expect(s.caption.length).toBeGreaterThan(3);
    expect(s.tick).toBe(s.ops.compares + s.ops.swaps + s.ops.writes + s.ops.visits);
    expect(s.tick).toBeGreaterThanOrEqual(prevTick);
    prevTick = s.tick;
  }
  for (const p of trace.phases) {
    expect(p.start).toBeGreaterThanOrEqual(0);
    expect(p.end).toBeGreaterThanOrEqual(p.start);
    expect(p.end).toBeLessThan(trace.steps.length);
  }
}

/** Sorting invariant: once an item is "done" it never moves or changes state again. */
function checkSorting(trace: AnyTrace) {
  const steps = trace.steps as { state: ArraySnapshot }[];
  const doneAt = new Map<number, number>();
  for (const s of steps) {
    for (const it of s.state.items) {
      const prev = doneAt.get(it.id);
      if (prev !== undefined) {
        expect(it.slot, `item ${it.id} moved after done`).toBe(prev);
        expect(it.state).toBe("done");
      } else if (it.state === "done") doneAt.set(it.id, it.slot);
    }
  }
  const last = steps[steps.length - 1].state.items;
  const bySlot = [...last].sort((a, b) => a.slot - b.slot);
  for (let i = 1; i < bySlot.length; i++)
    expect(bySlot[i - 1].value).toBeLessThanOrEqual(bySlot[i].value);
  expect(new Set(last.map((i) => i.slot)).size).toBe(last.length);
  expect(last.every((i) => i.level === 0 && i.state === "done")).toBe(true);
}

describe.each(ALGORITHMS.map((m) => [m.meta.slug, m] as const))("%s", (slug, mod) => {
  it("has valid metadata and links", () => {
    MetaSchema.parse(mod.meta);
    // Patterns are named after the technique and always run one example problem.
    if (mod.meta.kind === "pattern") {
      expect(mod.meta.family).toBe("patterns");
      expect(mod.meta.example, "pattern needs an example problem").toBeTruthy();
    }
    if (mod.meta.family === "patterns") expect(mod.meta.kind).toBe("pattern");
    for (const s of [...mod.meta.prerequisites, ...mod.meta.related])
      expect(slugs.has(s), s).toBe(true);
    expect(existsSync(join(ROOT, "src/content/algorithms", `${slug}.mdx`)), "explanation mdx").toBe(
      true,
    );
  });

  it("has all five languages and every anchor in every file", () => {
    const dir = join(ROOT, "src/algorithms", slug, "code");
    const files = readdirSync(dir);
    const langs = new Set(files.map(languageOfFile));
    expect([...langs].sort()).toEqual(["cpp", "java", "javascript", "pseudo", "python"]);
    for (const f of files) {
      const parsed = parseCode(readFileSync(join(dir, f), "utf8"));
      for (const a of mod.anchors) expect(parsed.anchors[a], `${f} lacks @a:${a}`).toBeDefined();
      for (const line of parsed.lines) expect(line).not.toMatch(/@a:/);
    }
  });

  it("is deterministic for equal settings", () => {
    const v = defaultValues(mod.settings);
    const a = mod.build(v);
    const b = mod.build(v);
    expect(JSON.stringify(a.steps.map((s) => [s.anchor, s.caption]))).toBe(
      JSON.stringify(b.steps.map((s) => [s.anchor, s.caption])),
    );
  });

  it("emits every declared anchor across a few runs, and only declared anchors", () => {
    const emitted = new Set<string>();
    const base = defaultValues(mod.settings);
    const variants: Record<string, string | number>[] = [
      base,
      { ...base, seed: 3 },
      { ...base, seed: 99, pattern: "sorted" },
      { ...base, pattern: "reversed" },
      { ...base, target: "absent" },
      { ...base, maze: "empty" },
      { ...base, maze: "random" },
      { ...base, space: "graph" },
      { ...base, space: "graph", preset: "generated" },
      { ...base, preset: "custom", ops: "i 5, i 3, i 8, s 4, d 5, d 3, d 9, i 1, s 8" },
      { ...base, preset: "random" },
    ];
    for (const extra of EXTRA_VARIANTS[slug] ?? []) variants.push({ ...base, ...extra });
    for (const v of variants) {
      const tr = mod.build(v);
      checkTraceShape(tr, mod.anchors);
      for (const s of tr.steps) emitted.add(s.anchor);
    }
    if (mod.meta.stage === "grid") {
      // Goal walled in → unreachable.
      const rows = 7;
      const cols = 9;
      const walls = new Uint8Array(rows * cols);
      const goal = 3 * cols + 6;
      for (const d of [-cols, 1, cols, -1]) walls[goal + d] = 1;
      const tr = mod.build(
        { ...base, space: "grid" },
        { grid: { rows, cols, walls, start: 3 * cols + 1, goal } },
      );
      checkTraceShape(tr, mod.anchors);
      for (const s of tr.steps) emitted.add(s.anchor);
    }
    for (const a of mod.anchors) expect(emitted.has(a), `anchor ${a} never emitted`).toBe(true);
  });

  if (mod.meta.family === "sorting") {
    it.each(["random", "sorted", "reversed", "nearly", "few"])("sorts %s input", (pattern) => {
      for (const seed of [1, 2, 3]) {
        const v = { ...defaultValues(mod.settings), pattern, seed, size: 20 };
        checkSorting(mod.build(v));
      }
    });
    it("sorts custom input", () => {
      const v = {
        ...defaultValues(mod.settings),
        pattern: "custom",
        custom: "9, 1, 8, 2, 7, 3, 3",
      };
      checkSorting(mod.build(v));
    });
  }
});
