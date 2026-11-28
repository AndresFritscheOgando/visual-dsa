import { readFileSync } from "node:fs";

function dfs(adj, u, goal, visited, order) {
  visited[u] = true;
  order.push(u); // @a:visit
  if (u === goal) return true; // @a:found
  for (const v of adj[u]) {
    if (!visited[v] && dfs(adj, v, goal, visited, order)) return true;
  }
  return false; // @a:backtrack
}

const d = readFileSync(0, "utf8").trim().split(/\s+/).map(Number);
const [n, m, s, t] = d;
const adj = Array.from({ length: n }, () => []);
for (let i = 0; i < m; i++) {
  const u = d[4 + 2 * i], v = d[5 + 2 * i];
  adj[u].push(v);
  adj[v].push(u);
}
const order = [];
const reached = dfs(adj, s, t, new Array(n).fill(false), order);
// reached is false when the goal is unreachable // @a:missing
console.log(order.join(" "));
