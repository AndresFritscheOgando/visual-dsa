// Generates tests/cases/*.json from small, independent reference implementations.
// Run: node scripts/gen-cases.mjs   (output is committed; regenerate only on protocol changes)
import { mkdirSync, writeFileSync } from "node:fs";

let seed = 12345;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));

const out = {};

/* ---------- sorting: "n\nvalues" -> sorted ---------- */
{
  const cases = [
    [1, [5]],
    [2, [2, 1]],
    [5, [3, 1, 2, 5, 4]],
    [6, [1, 2, 3, 4, 5, 6]],
    [6, [6, 5, 4, 3, 2, 1]],
    [7, [4, 4, 1, 4, 2, 2, 9]],
  ].map(([n, a]) => ({ n, a }));
  for (let k = 0; k < 8; k++) {
    const n = ri(3, 40);
    cases.push({ n, a: Array.from({ length: n }, () => ri(1, 99)) });
  }
  out.sorting = cases.map(({ n, a }) => ({
    input: `${n}\n${a.join(" ")}`,
    expected: [...a].sort((x, y) => x - y).join(" "),
  }));
}

/* ---------- binary search: "n\nsorted\ntarget" -> index | -1 ---------- */
{
  const cases = [];
  for (let k = 0; k < 12; k++) {
    const n = ri(1, 40);
    const a = [];
    let v = ri(1, 5);
    for (let i = 0; i < n; i++) {
      a.push(v);
      v += ri(1, 4);
    }
    const present = k % 3 !== 2;
    const target = present ? a[ri(0, n - 1)] : a[ri(0, n - 1)] + (a.includes(a[0] + 1) ? 0 : 1);
    const idx = a.indexOf(target);
    cases.push({ input: `${n}\n${a.join(" ")}\n${target}`, expected: String(idx) });
  }
  cases.push({ input: "3\n1 5 9\n0", expected: "-1" }, { input: "3\n1 5 9\n10", expected: "-1" });
  out["binary-search"] = cases;
}

/* ---------- graphs ---------- */
function randomGraph(n, m, weighted) {
  const edges = [];
  const seen = new Set();
  for (let i = 1; i < n && edges.length < m; i++) {
    if (rnd() < 0.85) {
      const u = ri(0, i - 1);
      seen.add(`${u}-${i}`);
      edges.push([u, i, weighted ? ri(1, 9) : 1]);
    }
  }
  let guard = 0;
  while (edges.length < m && guard++ < 500) {
    const u = ri(0, n - 1);
    const v = ri(0, n - 1);
    if (u === v || seen.has(`${u}-${v}`) || seen.has(`${v}-${u}`)) continue;
    seen.add(`${u}-${v}`);
    edges.push([u, v, weighted ? ri(1, 9) : 1]);
  }
  return edges;
}
const adjOf = (n, edges) => {
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v, w] of edges) {
    adj[u].push([v, w]);
    adj[v].push([u, w]);
  }
  return adj;
};
{
  const bfs = [];
  const dfs = [];
  const dij = [];
  for (let k = 0; k < 10; k++) {
    const n = ri(2, 14);
    const m = ri(n - 1, n + 6);
    const s = ri(0, n - 1);
    const t = ri(0, n - 1);
    // BFS
    const e1 = randomGraph(n, m, false);
    const adj1 = adjOf(n, e1);
    const dist = Array(n).fill(-1);
    dist[s] = 0;
    const q = [s];
    while (q.length) {
      const u = q.shift();
      for (const [v] of adj1[u])
        if (dist[v] < 0) {
          dist[v] = dist[u] + 1;
          q.push(v);
        }
    }
    bfs.push({
      input: `${n} ${e1.length} ${s} ${t}\n${e1.map(([u, v]) => `${u} ${v}`).join("\n")}`,
      expected: String(dist[t]),
    });
    // DFS visit order until t is reached (recursive, adjacency in input order)
    const order = [];
    const seen = Array(n).fill(false);
    const go = (u) => {
      seen[u] = true;
      order.push(u);
      if (u === t) return true;
      for (const [v] of adj1[u]) if (!seen[v] && go(v)) return true;
      return false;
    };
    go(s);
    dfs.push({
      input: `${n} ${e1.length} ${s} ${t}\n${e1.map(([u, v]) => `${u} ${v}`).join("\n")}`,
      expected: order.join(" "),
    });
    // Dijkstra
    const e2 = randomGraph(n, m, true);
    const adj2 = adjOf(n, e2);
    const d = Array(n).fill(Number.POSITIVE_INFINITY);
    d[s] = 0;
    const done = Array(n).fill(false);
    for (;;) {
      let u = -1;
      for (let i = 0; i < n; i++)
        if (!done[i] && d[i] < Number.POSITIVE_INFINITY && (u < 0 || d[i] < d[u])) u = i;
      if (u < 0) break;
      done[u] = true;
      for (const [v, w] of adj2[u]) if (d[u] + w < d[v]) d[v] = d[u] + w;
    }
    dij.push({
      input: `${n} ${e2.length} ${s} ${t}\n${e2.map(([u, v, w]) => `${u} ${v} ${w}`).join("\n")}`,
      expected: String(Number.isFinite(d[t]) ? d[t] : -1),
    });
  }
  bfs.push({ input: "3 1 0 2\n0 1", expected: "-1" });
  dij.push({ input: "3 1 0 2\n0 1 4", expected: "-1" });
  out.bfs = bfs;
  out.dfs = dfs;
  out.dijkstra = dij;
}

/* ---------- A* grid: "rows cols\n grid" -> shortest path length | -1 ---------- */
{
  const cases = [];
  for (let k = 0; k < 10; k++) {
    const rows = ri(3, 12);
    const cols = ri(3, 16);
    const g = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => (rnd() < 0.25 ? "#" : ".")),
    );
    const s = [ri(0, rows - 1), ri(0, cols - 1)];
    let t = [ri(0, rows - 1), ri(0, cols - 1)];
    if (t[0] === s[0] && t[1] === s[1]) t = [(s[0] + 1) % rows, s[1]];
    g[s[0]][s[1]] = "S";
    g[t[0]][t[1]] = "G";
    const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
    dist[s[0]][s[1]] = 0;
    const q = [s];
    while (q.length) {
      const [r, c] = q.shift();
      for (const [dr, dc] of [
        [-1, 0],
        [0, 1],
        [1, 0],
        [0, -1],
      ]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nc < 0 || nr >= rows || nc >= cols || g[nr][nc] === "#" || dist[nr][nc] >= 0)
          continue;
        dist[nr][nc] = dist[r][c] + 1;
        q.push([nr, nc]);
      }
    }
    cases.push({
      input: `${rows} ${cols}\n${g.map((r) => r.join("")).join("\n")}`,
      expected: String(dist[t[0]][t[1]]),
    });
  }
  cases.push({ input: "3 3\nS#.\n##.\n..G", expected: "-1" });
  out["a-star"] = cases;
}

/* ---------- BST: "q\n ops" -> search results (1/0) then inorder ---------- */
{
  const cases = [];
  for (let k = 0; k < 8; k++) {
    const ops = [];
    const set = new Set();
    const results = [];
    const q = ri(3, 25);
    for (let i = 0; i < q; i++) {
      const r = rnd();
      const x = ri(1, 40);
      if (r < 0.55) {
        ops.push(`i ${x}`);
        set.add(x);
      } else if (r < 0.8) {
        ops.push(`s ${x}`);
        results.push(set.has(x) ? "1" : "0");
      } else {
        ops.push(`d ${x}`);
        set.delete(x);
      }
    }
    const inorder = [...set].sort((a, b) => a - b);
    cases.push({ input: `${q}\n${ops.join("\n")}`, expected: [...results, ...inorder].join(" ") });
  }
  out.bst = cases;
}

/* ---------- AVL: "n\nvalues" -> preorder ---------- */
{
  const h = (t) => (t ? t.h : 0);
  const upd = (t) => {
    t.h = 1 + Math.max(h(t.l), h(t.r));
    return t;
  };
  const rotR = (y) => {
    const x = y.l;
    y.l = x.r;
    x.r = y;
    upd(y);
    return upd(x);
  };
  const rotL = (x) => {
    const y = x.r;
    x.r = y.l;
    y.l = x;
    upd(x);
    return upd(y);
  };
  const ins = (t, v) => {
    if (!t) return { v, l: null, r: null, h: 1 };
    if (v < t.v) t.l = ins(t.l, v);
    else if (v > t.v) t.r = ins(t.r, v);
    else return t;
    upd(t);
    const b = h(t.l) - h(t.r);
    if (b > 1 && v < t.l.v) return rotR(t);
    if (b < -1 && v > t.r.v) return rotL(t);
    if (b > 1 && v > t.l.v) {
      t.l = rotL(t.l);
      return rotR(t);
    }
    if (b < -1 && v < t.r.v) {
      t.r = rotR(t.r);
      return rotL(t);
    }
    return t;
  };
  const pre = (t, acc) => {
    if (!t) return acc;
    acc.push(t.v);
    pre(t.l, acc);
    pre(t.r, acc);
    return acc;
  };
  const cases = [
    [10, 20, 30, 40, 50, 25],
    [3, 2, 1],
    [1, 2, 3],
    [5, 3, 4],
    [5, 7, 6],
  ];
  for (let k = 0; k < 6; k++) cases.push(Array.from({ length: ri(3, 25) }, () => ri(1, 60)));
  out.avl = cases.map((vals) => {
    let t = null;
    for (const v of vals) t = ins(t, v);
    return { input: `${vals.length}\n${vals.join(" ")}`, expected: pre(t, []).join(" ") };
  });
}

/* ================= v1.1 cases (appended: earlier cases keep their random sequence) ================= */

/* ---------- topological sort: "n m\n u v ..." -> Kahn order (FIFO, input order) | CYCLE ---------- */
{
  const cases = [];
  const kahn = (n, edges) => {
    const indeg = Array(n).fill(0);
    for (const [, v] of edges) indeg[v]++;
    const q = [];
    for (let u = 0; u < n; u++) if (indeg[u] === 0) q.push(u);
    const order = [];
    while (q.length) {
      const u = q.shift();
      order.push(u);
      for (const [a, b] of edges) if (a === u && --indeg[b] === 0) q.push(b);
    }
    return order.length === n ? order.join(" ") : "CYCLE";
  };
  for (let k = 0; k < 12; k++) {
    const n = ri(2, 12);
    const perm = Array.from({ length: n }, (_, i) => i).sort(() => rnd() - 0.5);
    const edges = [];
    const seen = new Set();
    for (let e = 0; e < ri(n - 1, 2 * n); e++) {
      let a = ri(0, n - 1);
      let b = ri(0, n - 1);
      if (a === b) continue;
      if (perm.indexOf(a) > perm.indexOf(b)) [a, b] = [b, a];
      if (seen.has(`${a}-${b}`)) continue;
      seen.add(`${a}-${b}`);
      edges.push([a, b]);
    }
    if (k % 4 === 3 && edges.length) {
      const [a, b] = edges[0];
      edges.push([b, a]); // close a cycle
    }
    cases.push({
      input: `${n} ${edges.length}\n${edges.map((e) => e.join(" ")).join("\n")}`,
      expected: kahn(n, edges),
    });
  }
  cases.push({ input: "3 3\n0 1\n1 2\n2 0", expected: "CYCLE" });
  out["topological-sort"] = cases;
}

/* ---------- trie: "q\n op word" -> search/prefix results (1/0), then node count ---------- */
{
  const cases = [];
  for (let k = 0; k < 10; k++) {
    const words = new Set();
    const ops = [];
    const res = [];
    const q = ri(3, 16);
    for (let i = 0; i < q; i++) {
      const w = Array.from({ length: ri(1, 4) }, () => "abc"[ri(0, 2)]).join("");
      const r = rnd();
      if (r < 0.5) {
        ops.push(`insert ${w}`);
        words.add(w);
      } else if (r < 0.75) {
        ops.push(`search ${w}`);
        res.push(words.has(w) ? 1 : 0);
      } else {
        ops.push(`prefix ${w}`);
        res.push([...words].some((x) => x.startsWith(w)) ? 1 : 0);
      }
    }
    const prefixes = new Set();
    for (const w of words) for (let i = 1; i <= w.length; i++) prefixes.add(w.slice(0, i));
    cases.push({ input: `${q}\n${ops.join("\n")}`, expected: [...res, prefixes.size].join(" ") });
  }
  out.trie = cases;
}

/* ---------- LCS: "A\nB" -> "length subsequence" (traceback prefers up on ties) ---------- */
{
  const lcsRef = (a, b) => {
    const n = a.length;
    const m = b.length;
    const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
    for (let i = 1; i <= n; i++)
      for (let j = 1; j <= m; j++)
        dp[i][j] =
          a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    let s = "";
    for (let i = n, j = m; i > 0 && j > 0; ) {
      if (a[i - 1] === b[j - 1]) {
        s = a[i - 1] + s;
        i--;
        j--;
      } else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
      else j--;
    }
    return `${dp[n][m]} ${s}`.trim();
  };
  const cases = [
    ["ABCBDAB", "BDCABA"],
    ["AAA", "BBB"],
    ["X", "X"],
  ];
  for (let k = 0; k < 9; k++) {
    const g = () => Array.from({ length: ri(1, 12) }, () => "ABCD"[ri(0, 3)]).join("");
    cases.push([g(), g()]);
  }
  out.lcs = cases.map(([a, b]) => ({ input: `${a}\n${b}`, expected: lcsRef(a, b) }));
}

/* ---------- 0/1 knapsack: "n W\n w v ..." -> best value, then 1-based items taken ---------- */
{
  const cases = [];
  const solve = (items, W) => {
    const n = items.length;
    const dp = Array.from({ length: n + 1 }, () => Array(W + 1).fill(0));
    for (let k = 1; k <= n; k++)
      for (let c = 0; c <= W; c++) {
        const [w, v] = items[k - 1];
        dp[k][c] = w > c ? dp[k - 1][c] : Math.max(dp[k - 1][c], v + dp[k - 1][c - w]);
      }
    // Independent check: brute force over every subset.
    let brute = 0;
    for (let mask = 0; mask < 1 << n; mask++) {
      let w = 0;
      let v = 0;
      for (let k = 0; k < n; k++) if (mask & (1 << k)) [w, v] = [w + items[k][0], v + items[k][1]];
      if (w <= W) brute = Math.max(brute, v);
    }
    if (brute !== dp[n][W]) throw new Error("knapsack reference mismatch");
    const taken = [];
    for (let k = n, c = W; k >= 1; k--)
      if (dp[k][c] !== dp[k - 1][c]) {
        taken.unshift(k);
        c -= items[k - 1][0];
      }
    return [dp[n][W], ...taken].join(" ");
  };
  const fixed = [
    [
      [
        [1, 1],
        [3, 4],
        [4, 5],
        [5, 7],
      ],
      7,
    ],
    [[[5, 10]], 3],
  ];
  for (let k = 0; k < 10; k++) {
    const items = Array.from({ length: ri(1, 8) }, () => [ri(1, 9), ri(1, 30)]);
    fixed.push([items, ri(1, 15)]);
  }
  for (const [items, W] of fixed)
    cases.push({
      input: `${items.length} ${W}\n${items.map((x) => x.join(" ")).join("\n")}`,
      expected: solve(items, W),
    });
  out.knapsack = cases;
}

/* ---------- KMP: "text\npattern" -> match indices (naive reference) | -1 ---------- */
{
  const naive = (t, p) => {
    const r = [];
    for (let s = 0; s + p.length <= t.length; s++) if (t.slice(s, s + p.length) === p) r.push(s);
    return r.length ? r.join(" ") : "-1";
  };
  const cases = [
    ["ABABDABACDABABCABAB", "ABABCABAB"],
    ["AAAAAA", "AA"],
    ["ABC", "D"],
    ["AB", "ABC"],
  ];
  for (let k = 0; k < 10; k++) {
    const p = Array.from({ length: ri(1, 5) }, () => "AB"[ri(0, 1)]).join("");
    const t = Array.from({ length: ri(1, 40) }, () => "AB"[ri(0, 1)]).join("");
    cases.push([t, p]);
  }
  out.kmp = cases.map(([t, p]) => ({ input: `${t}\n${p}`, expected: naive(t, p) }));
}

/* ---------- sliding window: "s" -> "length substring" (first longest, brute force) ---------- */
{
  const brute = (s) => {
    let best = [0, 0];
    for (let a = 0; a < s.length; a++)
      for (let b = a; b < s.length; b++) {
        if (new Set(s.slice(a, b + 1)).size !== b - a + 1) break;
        if (b - a + 1 > best[1]) best = [a, b - a + 1];
      }
    return `${best[1]} ${s.slice(best[0], best[0] + best[1])}`;
  };
  const cases = ["abcabcbbpwwkew", "bbbbb", "pwwkew", "a", "abcdef", "dvdf", "abba"];
  for (let k = 0; k < 7; k++)
    cases.push(Array.from({ length: ri(1, 40) }, () => "abcde"[ri(0, 4)]).join(""));
  out["sliding-window"] = cases.map((s) => ({ input: s, expected: brute(s) }));
}

/* ---------- linked list: "q\n ops" -> find results, then the final list ---------- */
{
  const cases = [];
  const fixed = [
    [
      "append 4",
      "append 8",
      "append 15",
      "prepend 2",
      "insert 6 2",
      "delete 8",
      "find 15",
      "reverse",
    ],
    ["reverse", "find 3", "delete 3", "insert 5 9", "insert 1 0", "reverse"],
  ];
  for (let k = 0; k < 10; k++) {
    const ops = [];
    let size = 0;
    for (let i = 0; i < ri(3, 18); i++) {
      const r = rnd();
      const v = ri(1, 20);
      if (r < 0.25 && size < 12) {
        ops.push(`append ${v}`);
        size++;
      } else if (r < 0.4 && size < 12) {
        ops.push(`prepend ${v}`);
        size++;
      } else if (r < 0.55 && size < 12) {
        ops.push(`insert ${v} ${ri(-1, size + 2)}`);
        size++;
      } else if (r < 0.7) ops.push(`delete ${v}`);
      else if (r < 0.9) ops.push(`find ${v}`);
      else ops.push("reverse");
    }
    fixed.push(ops);
  }
  for (const ops of fixed) {
    let a = [];
    const res = [];
    for (const op of ops) {
      const [o, x, y] = op.split(" ");
      const v = Number(x);
      if (o === "append") a.push(v);
      else if (o === "prepend") a.unshift(v);
      else if (o === "insert") a.splice(Math.max(0, Math.min(a.length, Number(y))), 0, v);
      else if (o === "delete") {
        const i = a.indexOf(v);
        if (i >= 0) a.splice(i, 1);
      } else if (o === "find") res.push(a.indexOf(v));
      else a = a.reverse();
    }
    cases.push({ input: `${ops.length}\n${ops.join("\n")}`, expected: [...res, ...a].join(" ") });
  }
  out["linked-list"] = cases;
}

/* ---------- fast & slow pointers: "n entry\n values" -> cycle entry index | -1 ---------- */
{
  const cases = [];
  for (let k = 0; k < 12; k++) {
    const n = ri(1, 20);
    const entry = k % 3 === 0 ? -1 : ri(0, n - 1);
    const vals = Array.from({ length: n }, () => ri(1, 99));
    cases.push({ input: `${n} ${entry}\n${vals.join(" ")}`, expected: String(entry) });
  }
  out["fast-slow-pointers"] = cases;
}

/* ---------- hash table: "cap resize q\n ops" -> gets, capacity, entries by bucket ---------- */
{
  const KEYS = [
    "apple",
    "pear",
    "fig",
    "plum",
    "kiwi",
    "lime",
    "ab",
    "ba",
    "cat",
    "act",
    "tac",
    "dog",
    "god",
    "x",
    "yy",
    "z9",
  ];
  const h = (k) => [...k].reduce((s, c) => s + c.charCodeAt(0), 0);
  const cases = [];
  const sims = [
    [
      4,
      1,
      [
        "put apple 3",
        "put pear 5",
        "put fig 2",
        "put plum 7",
        "get pear",
        "put kiwi 1",
        "delete fig",
        "get fig",
        "put lime 4",
      ],
    ],
    [
      4,
      0,
      ["put cat 1", "put act 2", "put tac 3", "get act", "delete cat", "get cat", "put cat 9"],
    ],
  ];
  for (let k = 0; k < 10; k++) {
    const ops = [];
    for (let i = 0; i < ri(3, 30); i++) {
      const key = KEYS[ri(0, KEYS.length - 1)];
      const r = rnd();
      ops.push(r < 0.55 ? `put ${key} ${ri(0, 99)}` : r < 0.8 ? `get ${key}` : `delete ${key}`);
    }
    sims.push([k % 2 ? 8 : 4, k % 3 ? 1 : 0, ops]);
  }
  for (const [cap0, resize, ops] of sims) {
    let buckets = Array.from({ length: cap0 }, () => []);
    let size = 0;
    const res = [];
    for (const op of ops) {
      const [o, key, val] = op.split(" ");
      const chain = buckets[h(key) % buckets.length];
      const i = chain.findIndex((e) => e[0] === key);
      if (o === "put") {
        if (i >= 0) chain[i][1] = Number(val);
        else {
          chain.push([key, Number(val)]);
          size++;
          if (resize && size > 0.75 * buckets.length) {
            const old = buckets;
            buckets = Array.from({ length: old.length * 2 }, () => []);
            for (const c of old) for (const e of c) buckets[h(e[0]) % buckets.length].push(e);
          }
        }
      } else if (o === "get") res.push(i >= 0 ? chain[i][1] : -1);
      else if (i >= 0) {
        chain.splice(i, 1);
        size--;
      }
    }
    const entries = buckets.flatMap((c) => c.map(([k2, v]) => `${k2}=${v}`));
    cases.push({
      input: `${cap0} ${resize} ${ops.length}\n${ops.join("\n")}`,
      expected: [...res, buckets.length, ...entries].join(" "),
    });
  }
  out["hash-table"] = cases;
}

/* ---------- LRU cache: "cap q\n ops" -> gets, then keys most → least recent ---------- */
{
  const cases = [];
  const sims = [
    [3, ["put 1 1", "put 2 2", "get 1", "put 3 3", "get 2", "put 4 4", "get 1", "get 3", "get 4"]],
    [2, ["put 1 10", "put 1 11", "get 1", "put 2 20", "put 3 30", "get 1", "get 2"]],
  ];
  for (let k = 0; k < 10; k++) {
    const ops = [];
    for (let i = 0; i < ri(3, 25); i++) {
      const key = ri(1, 6);
      ops.push(rnd() < 0.5 ? `put ${key} ${ri(0, 99)}` : `get ${key}`);
    }
    sims.push([ri(2, 5), ops]);
  }
  for (const [cap, ops] of sims) {
    // Independent model: a Map keeps insertion order, so re-inserting marks "most recent".
    const m = new Map();
    const res = [];
    for (const op of ops) {
      const [o, ks, vs] = op.split(" ");
      const key = Number(ks);
      if (o === "get") {
        if (!m.has(key)) res.push(-1);
        else {
          const v = m.get(key);
          m.delete(key);
          m.set(key, v);
          res.push(v);
        }
      } else {
        if (m.has(key)) m.delete(key);
        else if (m.size === cap) m.delete(m.keys().next().value);
        m.set(key, Number(vs));
      }
    }
    cases.push({
      input: `${cap} ${ops.length}\n${ops.join("\n")}`,
      expected: [...res, ...[...m.keys()].reverse()].join(" "),
    });
  }
  out["lru-cache"] = cases;
}

mkdirSync("tests/cases", { recursive: true });
for (const [name, cases] of Object.entries(out)) {
  writeFileSync(`tests/cases/${name}.json`, `${JSON.stringify(cases, null, 2)}\n`);
}
console.log(
  Object.entries(out)
    .map(([k, v]) => `${k}: ${v.length}`)
    .join(", "),
);
