import { readFileSync } from "node:fs";

function binarySearch(a, target) {
  let lo = 0, hi = a.length - 1; // @a:init
  while (lo <= hi) {
    const mid = (lo + hi) >> 1; // @a:mid
    if (a[mid] === target) return mid; // @a:found
    if (a[mid] < target) lo = mid + 1; // @a:right
    else hi = mid - 1; // @a:left
  }
  return -1; // @a:missing
}

const [n, ...rest] = readFileSync(0, "utf8").trim().split(/\s+/).map(Number);
console.log(binarySearch(rest.slice(0, n), rest[n]));
