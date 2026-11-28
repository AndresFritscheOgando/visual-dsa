import { readFileSync } from "node:fs";

function topologicalSort(n, edges) {
  const adj = Array.from({ length: n }, () => []);
  const indeg = new Array(n).fill(0);
  for (const [u, v] of edges) {
    adj[u].push(v);
    indeg[v]++; // @a:count
  }
  const queue = [];
  for (let u = 0; u < n; u++) if (indeg[u] === 0) queue.push(u); // @a:seed-queue
  const order = [];
  for (let head = 0; head < queue.length; head++) {
    const u = queue[head]; // @a:dequeue
    order.push(u);
    for (const v of adj[u]) {
      indeg[v]--; // @a:relax,ready
      if (indeg[v] === 0) queue.push(v); // @a:ready
    }
  }
  if (order.length === n) return order; // @a:result
  return null; // cycle: some nodes never reach in-degree 0 // @a:cycle
}

const d = readFileSync(0, "utf8").trim().split(/\s+/).map(Number);
const [n, m] = d;
const edges = [];
for (let i = 0; i < m; i++) edges.push([d[2 + 2 * i], d[3 + 2 * i]]);
const order = topologicalSort(n, edges);
console.log(order === null ? "CYCLE" : order.join(" "));
