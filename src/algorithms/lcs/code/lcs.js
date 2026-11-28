import { readFileSync } from "node:fs";

function lcs(a, b) {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0)); // @a:base
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (a[i - 1] === b[j - 1]) dp[i][j] = dp[i - 1][j - 1] + 1; // @a:match
      else dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]); // @a:skip
    }
  }
  // walk back from the corner to recover the letters
  let i = n;
  let j = m;
  let out = "";
  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1]) { // @a:traceback
      out = a[i - 1] + out;
      i--;
      j--;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) i--; // @a:traceback
    else j--; // @a:traceback
  }
  return [dp[n][m], out]; // @a:result
}

const [a, b] = readFileSync(0, "utf8").trim().split(/\s+/);
const [length, seq] = lcs(a, b);
console.log(`${length} ${seq}`.trim());
