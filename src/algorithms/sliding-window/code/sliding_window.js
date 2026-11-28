import { readFileSync } from "node:fs";

function longestUniqueSubstring(s) {
  const last = new Map();
  let left = 0;
  let bestStart = 0;
  let bestLen = 0; // @a:init
  for (let right = 0; right < s.length; right++) {
    const c = s[right];
    if (last.has(c) && last.get(c) >= left) { // @a:repeat,expand
      left = last.get(c) + 1; // jump past the earlier copy // @a:shrink
    }
    last.set(c, right); // @a:record,best
    if (right - left + 1 > bestLen) {
      bestStart = left;
      bestLen = right - left + 1; // @a:best
    }
  }
  return [bestStart, bestLen]; // @a:result
}

const s = readFileSync(0, "utf8").trim().split(/\s+/)[0];
const [start, len] = longestUniqueSubstring(s);
console.log(`${len} ${s.slice(start, start + len)}`);
