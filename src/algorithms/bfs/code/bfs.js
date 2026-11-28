import { readFileSync } from "node:fs";

function bfs(adj, s, t) {
  const dist = new Array(adj.length).fill(-1);
  dist[s] = 0; // @a:init
  const queue = [s];
  for (let head = 0; head < queue.length; ) {
    const u = queue[head++]; // @a:dequeue
    if (u === t) return dist[t]; // @a:found
    for (const v of adj[u]) {
      if (dist[v] === -1) { // @a:enqueue
        dist[v] = dist[u] + 1; // @a:enqueue
        queue.push(v); // @a:enqueue
      }
    }
  }
  return -1; // @a:missing
}

const d = readFileSync(0, "utf8").trim().split(/\s+/).map(Number);
const [n, m, s, t] = d;
const adj = Array.from({ length: n }, () => []);
for (let i = 0; i < m; i++) {
  const u = d[4 + 2 * i], v = d[5 + 2 * i];
  adj[u].push(v);
  adj[v].push(u);
}
console.log(bfs(adj, s, t));
