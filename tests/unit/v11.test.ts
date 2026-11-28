import { describe, expect, it } from "vitest";
import { simpleHash } from "../../src/algorithms/hash-table/trace";
import { failureTable, kmpSearch } from "../../src/algorithms/kmp/trace";
import { getModule } from "../../src/algorithms/registry";
import { longestUnique } from "../../src/algorithms/sliding-window/trace";
import { makeDag } from "../../src/engine/dags";
import { parseOpSequence } from "../../src/engine/inputs";
import { defaultValues, FAMILIES, type SettingValues } from "../../src/engine/module";
import { createRng, randInt } from "../../src/engine/rng";
import type {
  AnyTrace,
  BucketSnapshot,
  GraphSnapshot,
  LinkedSnapshot,
  StringSnapshot,
  TableSnapshot,
  TableStatic,
  TreeSnapshot,
} from "../../src/engine/types";
import { en } from "../../src/i18n/en";

const run = (slug: string, v: SettingValues = {}): AnyTrace => {
  const m = getModule(slug);
  if (!m) throw new Error(`no module ${slug}`);
  return m.build({ ...defaultValues(m.settings), ...v });
};
const states = <S>(t: AnyTrace) => t.steps.map((s) => s.state as S);
/** Last step of every phase whose label matches, with its label. */
const phaseEnds = (t: AnyTrace) =>
  [...t.phases]
    .sort((a, b) => a.start - b.start)
    .map((p) => ({ label: p.label, step: t.steps[p.end] }));

describe("families and catalog", () => {
  it("every family has algorithms and a label", () => {
    const all = FAMILIES.map((f) => getModuleFamily(f));
    for (const [i, f] of FAMILIES.entries()) {
      expect(all[i], f).toBeGreaterThan(0);
      expect(en.catalog.families[f], f).toBeTruthy();
    }
  });
  it("labels pathfinding and graphs separately", () => {
    expect(en.catalog.families.pathfinding).toBe("Pathfinding");
    expect(en.catalog.families.graphs).toBe("Graphs");
    expect(en.catalog.families.dp).toBe("Dynamic programming");
  });
});

function getModuleFamily(f: string): number {
  const slugs = [
    "bubble-sort",
    "insertion-sort",
    "merge-sort",
    "quick-sort",
    "heap-sort",
    "binary-search",
    "bfs",
    "dfs",
    "dijkstra",
    "a-star",
    "bst",
    "avl",
    "topological-sort",
    "trie",
    "lcs",
    "knapsack",
    "kmp",
    "sliding-window",
    "linked-list",
    "fast-slow-pointers",
    "hash-table",
    "lru-cache",
  ];
  return slugs.filter((s) => getModule(s)?.meta.family === f).length;
}

describe("operation sequence parser", () => {
  const grammar = {
    insert: { shapes: [["int", { literal: "at" }, "int"] as const].map((x) => [...x]) },
    find: { shapes: [["int"]] as ("int" | "word")[][], aliases: ["f"] },
    reverse: { shapes: [[]] },
  };
  it("reads verbs, aliases and literals; clamps numbers", () => {
    const p = parseOpSequence("insert 6 at 2, f 5000; reverse\nfind -3", grammar, {
      maxOps: 10,
      min: 0,
      max: 999,
    });
    expect(p.ops).toEqual([
      { op: "insert", args: [6, 2] },
      { op: "find", args: [999] },
      { op: "reverse", args: [] },
      { op: "find", args: [0] },
    ]);
    expect(p.skipped).toEqual([]);
  });
  it("reports unreadable entries and truncation like typed arrays", () => {
    const p = parseOpSequence("find 1, fly 2, insert 3 to 4, find 2, find 3", grammar, {
      maxOps: 2,
    });
    expect(p.ops).toHaveLength(2);
    expect(p.skipped).toEqual(["fly 2", "insert 3 to 4"]);
    expect(p.truncated).toBe(true);
  });
  it("puts the report in the first caption", () => {
    const t = run("trie", { ops: "insert cat, insert 42, search cat" });
    expect(t.steps[0].caption).toContain('Skipped 1 unreadable entry: "insert 42"');
  });
});

describe("topological sort", () => {
  const orderOf = (t: AnyTrace) => states<GraphSnapshot>(t).at(-1)?.output ?? [];
  it("orders every arrow forward on DAG presets and generated graphs", () => {
    const cases: SettingValues[] = [
      { preset: "courses" },
      { preset: "build" },
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((seed) => ({
        preset: "generated",
        seed,
        nodes: 5 + seed * 2,
      })),
    ];
    for (const v of cases) {
      const t = run("topological-sort", v);
      const st = makeDag(String(v.preset), Number(v.nodes ?? 10), Number(v.seed ?? 7));
      const order = orderOf(t);
      expect(order).toHaveLength(st.nodes.length);
      const pos = new Map(order.map((u, i) => [u, i]));
      for (const e of st.edges) expect(pos.get(e.u)!).toBeLessThan(pos.get(e.v)!);
    }
  });
  it("badges always show the in-degree still unmet", () => {
    const t = run("topological-sort");
    const st = makeDag("courses", 10, 7);
    const last = states<GraphSnapshot>(t).at(-1)!;
    expect(last.badges?.every((b) => b === "0")).toBe(true);
    // After counting, a node's badge equals its number of incoming arrows.
    const counted = t.steps[t.phases[0].end].state as GraphSnapshot;
    for (const n of st.nodes)
      expect(Number(counted.badges?.[n.id])).toBe(st.edges.filter((e) => e.v === n.id).length);
  });
  it("reports a cycle and rejects the nodes that wait on it", () => {
    const t = run("topological-sort", { preset: "cyclic" });
    expect(t.result).toMatch(/Cycle/);
    const last = states<GraphSnapshot>(t).at(-1)!;
    const rejected = last.nodes.flatMap((n, i) => (n.state === "rejected" ? [i] : []));
    expect(rejected.sort()).toEqual([3, 4, 5, 6]);
    expect(t.steps.at(-1)?.caption).toMatch(/E → F → D → E/);
  });
  it("counts in-degree writes, removals and dequeues on the race clock", () => {
    const t = run("topological-sort");
    const st = makeDag("courses", 10, 7);
    const ops = t.steps.at(-1)!.ops;
    // E counting writes + E decrements + V output appends.
    expect(ops.writes).toBe(2 * st.edges.length + st.nodes.length);
    expect(ops.visits).toBe(st.nodes.length);
  });
});

describe("trie", () => {
  it("search and prefix answers match a reference set", () => {
    const rng = createRng(5);
    for (let k = 0; k < 20; k++) {
      const ops: string[] = [];
      for (let i = 0; i < 12; i++) {
        const w = Array.from({ length: randInt(rng, 1, 4) }, () => "abc"[randInt(rng, 0, 2)]).join(
          "",
        );
        ops.push(`${["insert", "search", "prefix"][randInt(rng, 0, 2)]} ${w}`);
      }
      const words = new Set<string>();
      const expected: boolean[] = [];
      for (const op of ops) {
        const [verb, w] = op.split(" ");
        if (verb === "insert") words.add(w);
        else if (verb === "search") expected.push(words.has(w));
        else expected.push([...words].some((x) => x.startsWith(w)));
      }
      const t = run("trie", { ops: ops.join(", ") });
      const got = phaseEnds(t)
        .filter((p) => !/Insert/.test(p.label))
        .map((p) => p.step.anchor === "found" || p.step.anchor === "prefix-yes");
      expect(got).toEqual(expected);
      // One node per distinct prefix, plus the root.
      const prefixes = new Set([...words].flatMap((w) => [...w].map((_, i) => w.slice(0, i + 1))));
      expect((t.steps.at(-1)!.state as TreeSnapshot).nodes).toHaveLength(prefixes.size + 1);
    }
  });
});

/** Every DP write equals the recurrence of the cells it read (arrows). */
function checkTable(t: AnyTrace, rule: (vals: number[], cell: number, st: TableStatic) => number) {
  const st = t.static as TableStatic;
  let writes = 0;
  for (const s of t.steps) {
    if (
      s.anchor !== "match" &&
      s.anchor !== "skip" &&
      s.anchor !== "choose" &&
      s.anchor !== "no-fit"
    )
      continue;
    const snap = s.state as TableSnapshot;
    const cell = snap.states.indexOf("moving");
    expect(cell).toBeGreaterThanOrEqual(0);
    expect(snap.arrows.every((a) => a.to === cell)).toBe(true);
    const reads = snap.arrows.map((a) => snap.values[a.from] as number);
    expect(snap.values[cell]).toBe(rule(reads, cell, st));
    writes++;
  }
  return writes;
}

describe("longest common subsequence", () => {
  const isSubseq = (s: string, of: string) => {
    let i = 0;
    for (const ch of of) if (ch === s[i]) i++;
    return i === s.length;
  };
  it("fills every cell by the recurrence and traces back a valid answer", () => {
    const rng = createRng(9);
    for (let k = 0; k < 15; k++) {
      const g = () =>
        Array.from({ length: randInt(rng, 1, 12) }, () => "ABCD"[randInt(rng, 0, 3)]).join("");
      const a = g();
      const b = g();
      const t = run("lcs", { a, b });
      const writes = checkTable(t, (reads, _cell, st) =>
        // A match reads one (diagonal) cell; a mismatch reads up and left.
        reads.length === 1 ? reads[0] + 1 : Math.max(...reads) + 0 * st.cols,
      );
      expect(writes).toBe(a.length * b.length);
      const last = t.steps.at(-1)!.state as TableSnapshot;
      const lcs = last.result.join("");
      const n = a.length;
      const m = b.length;
      expect(last.values[n * (m + 1) + m]).toBe(lcs.length);
      expect(isSubseq(lcs, a) && isSubseq(lcs, b)).toBe(true);
      // Every cell is filled; writes count = whole table (base row/col included).
      expect(t.steps.at(-1)!.ops.writes).toBe((n + 1) * (m + 1));
    }
  });
});

describe("0/1 knapsack", () => {
  it("every cell is max(skip, take) and the answer matches brute force", () => {
    const rng = createRng(13);
    for (let k = 0; k < 15; k++) {
      const items = Array.from({ length: randInt(rng, 1, 6) }, () => [
        randInt(rng, 1, 9),
        randInt(rng, 1, 30),
      ]);
      const W = randInt(rng, 1, 15);
      const t = run("knapsack", { items: items.map((x) => x.join(":")).join(", "), capacity: W });
      checkTable(t, (reads, cell, st) => {
        const row = Math.floor(cell / st.cols);
        const v = items[row - 1][1];
        return reads.length === 1 ? reads[0] : Math.max(reads[0], v + reads[1]);
      });
      let brute = 0;
      for (let mask = 0; mask < 1 << items.length; mask++) {
        let w = 0;
        let v = 0;
        items.forEach(([iw, iv], i) => {
          if (mask & (1 << i)) {
            w += iw;
            v += iv;
          }
        });
        if (w <= W) brute = Math.max(brute, v);
      }
      expect(t.result).toBe(`Best value ${brute}`);
      // The chosen items fit and add up to the best value.
      const chosen = (t.steps.at(-1)!.state as TableSnapshot).result.map((r) =>
        Number(r.match(/^#(\d+)/)![1]),
      );
      const sum = chosen.reduce((s, i) => [s[0] + items[i - 1][0], s[1] + items[i - 1][1]], [0, 0]);
      expect(sum[0]).toBeLessThanOrEqual(W);
      expect(sum[1]).toBe(brute);
    }
  });
});

describe("KMP", () => {
  const naive = (t: string, p: string) => {
    const out: number[] = [];
    for (let s = 0; s + p.length <= t.length; s++) if (t.slice(s, s + p.length) === p) out.push(s);
    return out;
  };
  it("builds the failure table and finds exactly the naive matches", () => {
    const rng = createRng(21);
    for (let k = 0; k < 30; k++) {
      const text = Array.from({ length: randInt(rng, 1, 40) }, () => "AB"[randInt(rng, 0, 1)]).join(
        "",
      );
      const pat = Array.from({ length: randInt(rng, 1, 6) }, () => "AB"[randInt(rng, 0, 1)]).join(
        "",
      );
      expect(kmpSearch(text, pat)).toEqual(naive(text, pat));
      const t = run("kmp", { text, pattern: pat });
      const last = t.steps.at(-1)!.state as StringSnapshot;
      expect(last.aux[0].values.map(Number)).toEqual(failureTable(pat));
      // Matched characters stay green; i never moves backwards.
      const done = last.text.flatMap((s, i) => (s === "done" ? [i] : []));
      expect(done).toEqual(
        [...new Set(naive(text, pat).flatMap((s) => [...pat].map((_, j) => s + j)))].sort(
          (a, b) => a - b,
        ),
      );
      let prevI = 0;
      for (const s of states<StringSnapshot>(t)) {
        const i = s.markers.find((m) => m.label === "i" && m.row === "text");
        if (!i) continue;
        expect(i.index).toBeGreaterThanOrEqual(prevI);
        prevI = i.index;
      }
    }
  });
  it("only compares a text character once per step and never more than 2n in total", () => {
    const t = run("kmp", { text: "AAAAAAAAAAAAAAAAAAAB", pattern: "AAAB" });
    const searchCompares = t.steps.at(-1)!.ops.compares - t.steps[t.phases[0].end].ops.compares;
    expect(searchCompares).toBeLessThanOrEqual(2 * 20);
  });
});

describe("sliding window", () => {
  it("keeps the window free of repeats and finds the longest one", () => {
    const rng = createRng(33);
    for (let k = 0; k < 25; k++) {
      const text = Array.from(
        { length: randInt(rng, 1, 40) },
        () => "abcde"[randInt(rng, 0, 4)],
      ).join("");
      const t = run("sliding-window", { text });
      // The "repeat" step deliberately shows the clash, one step before left jumps past it.
      for (const step of t.steps.filter((x) => x.anchor !== "repeat")) {
        const s = step.state as StringSnapshot;
        const w = s.windows.find((x) => x.label === "window")!;
        const chars = text.slice(w.left, w.right + 1);
        expect(new Set(chars).size, `window ${chars}`).toBe(chars.length);
      }
      const [start, len] = longestUnique(text);
      // Brute force: longest substring without repeats.
      let best = 0;
      for (let a = 0; a < text.length; a++)
        for (let b = a; b < text.length && new Set(text.slice(a, b + 1)).size === b - a + 1; b++)
          best = Math.max(best, b - a + 1);
      expect(len).toBe(best);
      expect(t.result).toBe(`Longest "${text.slice(start, start + len)}" (${len})`);
    }
  });
});

/** Ids reachable from `from` along next; throws on a repeat (a cycle). */
function walk(s: LinkedSnapshot, from: number | null): number[] {
  const byId = new Map(s.nodes.map((n) => [n.id, n]));
  const out: number[] = [];
  for (let id = from; id !== null; id = byId.get(id)?.next ?? null) {
    if (out.includes(id)) throw new Error("cycle");
    out.push(id);
  }
  return out;
}

describe("linked list", () => {
  it("stays acyclic at every step and ends in the reference order", () => {
    const rng = createRng(41);
    for (let k = 0; k < 20; k++) {
      const ops: string[] = [];
      let arr: number[] = [];
      const finds: number[] = [];
      for (let i = 0; i < 14; i++) {
        const v = randInt(rng, 1, 15);
        const r = rng();
        if (r < 0.25 && arr.length < 12) {
          ops.push(`append ${v}`);
          arr.push(v);
        } else if (r < 0.4 && arr.length < 12) {
          ops.push(`prepend ${v}`);
          arr.unshift(v);
        } else if (r < 0.55 && arr.length < 12) {
          const at = randInt(rng, 0, arr.length + 1);
          ops.push(`insert ${v} at ${at}`);
          arr.splice(Math.min(at, arr.length), 0, v);
        } else if (r < 0.7) {
          ops.push(`delete ${v}`);
          const j = arr.indexOf(v);
          if (j >= 0) arr.splice(j, 1);
        } else if (r < 0.9) {
          ops.push(`find ${v}`);
          finds.push(arr.indexOf(v));
        } else {
          ops.push("reverse");
          arr = arr.reverse();
        }
      }
      const t = run("linked-list", { ops: ops.join(", ") });
      for (const s of states<LinkedSnapshot>(t))
        for (const n of s.nodes) expect(() => walk(s, n.id)).not.toThrow();
      const last = t.steps.at(-1)!.state as LinkedSnapshot;
      const head = last.pointers.find((p) => p.label === "head")!.at;
      const byId = new Map(last.nodes.map((n) => [n.id, n.label]));
      expect(walk(last, head).map((id) => Number(byId.get(id)))).toEqual(arr);
      const found = phaseEnds(t)
        .filter((p) => / Find /.test(p.label))
        .map((p) =>
          p.step.anchor === "found" ? Number(p.step.caption.match(/position (\d+)/)![1]) : -1,
        );
      expect(found).toEqual(finds);
    }
  });
  it("re-points one link per write", () => {
    const t = run("linked-list", { ops: "append 1, append 2, append 3, reverse" });
    const rev = t.phases.find((p) => p.label.endsWith("Reverse"))!;
    const flips = t.steps.slice(rev.start, rev.end + 1).filter((s) => s.anchor === "flip");
    expect(flips).toHaveLength(3);
  });
});

describe("fast & slow pointers", () => {
  it("finds the cycle entry (or none) for every length and entry", () => {
    for (let n = 4; n <= 20; n += 3) {
      for (const entry of ["none", "0", "1", String(n - 1), String(Math.floor(n / 2))]) {
        const t = run("fast-slow-pointers", { length: n, entry, seed: n });
        expect(t.result).toBe(entry === "none" ? "No cycle" : `Cycle enters at node ${entry}`);
        // Only this pattern's list may contain a cycle, and only through the last node.
        const s = t.steps[0].state as LinkedSnapshot;
        const last = s.nodes.find((x) => x.id === n - 1)!;
        expect(last.next).toBe(entry === "none" ? null : Number(entry));
      }
    }
  });
  it("moves fast two nodes per round and slow one", () => {
    const t = run("fast-slow-pointers", { length: 12, entry: "4" });
    for (const s of t.steps.filter((x) => x.anchor === "move")) expect(s.ops.visits % 3).toBe(0);
  });
});

describe("hash table", () => {
  it("keeps every entry in bucket hash % capacity of its own table", () => {
    const rng = createRng(77);
    const keys = ["apple", "pear", "fig", "plum", "kiwi", "lime", "cat", "act", "tac", "dog", "x"];
    for (let k = 0; k < 15; k++) {
      const ops: string[] = [];
      const ref = new Map<string, number>();
      const gets: (number | null)[] = [];
      for (let i = 0; i < 25; i++) {
        const key = keys[randInt(rng, 0, keys.length - 1)];
        const r = rng();
        if (r < 0.55) {
          const v = randInt(rng, 0, 99);
          ops.push(`put ${key} ${v}`);
          ref.set(key, v);
        } else if (r < 0.8) {
          ops.push(`get ${key}`);
          gets.push(ref.get(key) ?? null);
        } else {
          ops.push(`delete ${key}`);
          ref.delete(key);
        }
      }
      const t = run("hash-table", { ops: ops.join(", "), capacity: k % 2 ? "8" : "4" });
      for (const s of states<BucketSnapshot>(t)) {
        const cap = new Map(s.tables.map((x) => [x.id, x.capacity]));
        for (const e of s.entries) expect(e.bucket).toBe(simpleHash(e.key) % cap.get(e.table)!);
      }
      const got = phaseEnds(t)
        .filter((p) => / Get /.test(p.label))
        .map((p) =>
          p.step.anchor === "found" ? Number(p.step.caption.match(/→ (\d+)/)![1]) : null,
        );
      expect(got).toEqual(gets);
      const last = t.steps.at(-1)!.state as BucketSnapshot;
      expect(new Map(last.entries.map((e) => [e.key, Number(e.value)]))).toEqual(ref);
      // Load factor never ends above the threshold.
      expect(last.entries.length).toBeLessThanOrEqual(0.75 * last.tables[0].capacity);
    }
  });
  it("computing a hash is free; probes are visits and key checks compares", () => {
    const t = run("hash-table", { ops: "put cat 1, put act 2, get act" });
    const hashStep = t.steps.find((s) => s.anchor === "hash" && s.caption.startsWith("get"))!;
    const i = t.steps.indexOf(hashStep);
    expect(hashStep.tick).toBe(t.steps[i - 1].tick);
    const last = t.steps.at(-1)!.ops;
    expect(last.visits).toBe(3);
    // get act: "cat" ≠ "act" (1) + found (1); put act: "cat" ≠ "act" (1).
    expect(last.compares).toBe(3);
  });
});

describe("LRU cache", () => {
  it("never exceeds capacity and keeps the list in recency order", () => {
    const rng = createRng(91);
    for (let k = 0; k < 20; k++) {
      const cap = randInt(rng, 2, 5);
      const ops: string[] = [];
      for (let i = 0; i < 20; i++) ops.push(`${rng() < 0.5 ? "put" : "get"} ${randInt(rng, 1, 7)}`);
      const t = run("lru-cache", { ops: ops.join(", "), capacity: cap });
      for (const s of states<LinkedSnapshot>(t)) {
        const head = s.pointers.find((p) => p.label === "head")!.at;
        expect(walk(s, head).length).toBeLessThanOrEqual(cap);
        // Map entries point at live nodes holding their key.
        const byId = new Map(s.nodes.map((n) => [n.id, n]));
        for (const b of s.buckets ?? [])
          if (b.key !== null) expect(byId.get(b.target!)?.label).toBe(b.key);
      }
      // Reference: a Map whose insertion order is the recency order.
      const m = new Map<number, true>();
      const ends = phaseEnds(t);
      ops.forEach((op, i) => {
        const [verb, ks] = op.split(" ");
        const key = Number(ks);
        if (m.has(key)) {
          m.delete(key);
          m.set(key, true);
        } else if (verb === "put") {
          if (m.size === cap) m.delete(m.keys().next().value!);
          m.set(key, true);
        }
        const s = ends[i].step.state as LinkedSnapshot;
        const head = s.pointers.find((p) => p.label === "head")!.at;
        const byId = new Map(s.nodes.map((n) => [n.id, Number(n.label)]));
        expect(walk(s, head).map((id) => byId.get(id))).toEqual([...m.keys()].reverse());
      });
    }
  });
});
