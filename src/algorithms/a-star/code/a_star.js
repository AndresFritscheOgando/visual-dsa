import { readFileSync } from "node:fs";

class MinHeap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(x) {
    const a = this.a;
    a.push(x);
    for (let i = a.length - 1; i > 0; ) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      for (let i = 0; ; ) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

function aStar(grid, start, goal) {
  const rows = grid.length, cols = grid[0].length;
  const h = ([r, c]) => Math.abs(r - goal[0]) + Math.abs(c - goal[1]); // Manhattan
  const key = ([r, c]) => r * cols + c;
  const g = new Map([[key(start), 0]]); // @a:init
  const open = new MinHeap();
  open.push([h(start), start]);
  const closed = new Set();
  while (open.size) {
    const [, u] = open.pop(); // @a:pop
    if (closed.has(key(u))) continue;
    closed.add(key(u));
    if (key(u) === key(goal)) return g.get(key(u)); // @a:found
    const [r, c] = u;
    for (const v of [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]]) {
      if (v[0] < 0 || v[1] < 0 || v[0] >= rows || v[1] >= cols || grid[v[0]][v[1]] === "#") continue;
      const ng = g.get(key(u)) + 1;
      if (ng < (g.get(key(v)) ?? Infinity)) { // @a:relax
        g.set(key(v), ng); // @a:relax
        open.push([ng + h(v), v]);
      }
    }
  }
  return -1; // @a:missing
}

const [rows, cols, ...grid] = readFileSync(0, "utf8").trim().split(/\s+/);
const find = (ch) => {
  const r = grid.findIndex((row) => row.includes(ch));
  return [r, grid[r].indexOf(ch)];
};
console.log(aStar(grid.slice(0, Number(rows)), find("S"), find("G")));
