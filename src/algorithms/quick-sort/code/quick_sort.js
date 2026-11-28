import { readFileSync } from "node:fs";

function choosePivot(a, lo, hi) {
  return (lo + hi) >> 1; // middle element
}

function quickSort(a, lo, hi) { // @a:call
  if (lo >= hi) return; // @a:base
  const p = choosePivot(a, lo, hi);
  [a[p], a[hi]] = [a[hi], a[p]]; // @a:pivot
  const pivot = a[hi];
  let i = lo;
  for (let j = lo; j < hi; j++) {
    if (a[j] < pivot) { // @a:compare
      [a[i], a[j]] = [a[j], a[i]]; // @a:swap
      i++;
    }
  }
  [a[i], a[hi]] = [a[hi], a[i]]; // @a:place
  quickSort(a, lo, i - 1); // @a:recurse
  quickSort(a, i + 1, hi); // @a:recurse
}

const [n, ...rest] = readFileSync(0, "utf8").trim().split(/\s+/).map(Number);
const a = rest.slice(0, n);
quickSort(a, 0, n - 1);
console.log(a.join(" ")); // @a:end
