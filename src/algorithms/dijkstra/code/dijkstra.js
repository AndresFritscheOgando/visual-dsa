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

function dijkstra(adj, s, t) {
  const dist = new Array(adj.length).fill(Infinity);
  dist[s] = 0; // @a:init
  const pq = new MinHeap();
  pq.push([0, s]);
  while (pq.size) {
    const [d, u] = pq.pop(); // @a:pop
    if (d > dist[u]) continue; // stale entry
    if (u === t) return d; // @a:found
    for (const [v, w] of adj[u]) {
      if (d + w < dist[v]) { // @a:relax
        dist[v] = d + w; // @a:relax
        pq.push([dist[v], v]);
      }
    }
  }
  return -1; // @a:missing
}

const x = readFileSync(0, "utf8").trim().split(/\s+/).map(Number);
const [n, m, s, t] = x;
const adj = Array.from({ length: n }, () => []);
for (let i = 0; i < m; i++) {
  const [u, v, w] = x.slice(4 + 3 * i, 7 + 3 * i);
  adj[u].push([v, w]);
  adj[v].push([u, w]);
}
console.log(dijkstra(adj, s, t));
