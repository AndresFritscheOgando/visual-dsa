import { readFileSync } from "node:fs";

function knapsack(items, cap) {
  const n = items.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(cap + 1).fill(0)); // @a:base
  for (let k = 1; k <= n; k++) {
    const [w, v] = items[k - 1];
    for (let c = 0; c <= cap; c++) {
      if (w > c) dp[k][c] = dp[k - 1][c]; // doesn't fit: skip // @a:no-fit
      else dp[k][c] = Math.max(dp[k - 1][c], v + dp[k - 1][c - w]); // @a:choose
    }
  }
  // walk back up: a value that changed means item k was taken
  let c = cap;
  const taken = [];
  for (let k = n; k >= 1; k--) {
    if (dp[k][c] !== dp[k - 1][c]) { // @a:traceback
      taken.unshift(k);
      c -= items[k - 1][0]; // @a:traceback
    }
  }
  return [dp[n][cap], taken]; // @a:result
}

const d = readFileSync(0, "utf8").trim().split(/\s+/).map(Number);
const [n, cap] = d;
const items = [];
for (let i = 0; i < n; i++) items.push([d[2 + 2 * i], d[3 + 2 * i]]);
const [best, taken] = knapsack(items, cap);
console.log([best, ...taken].join(" "));
