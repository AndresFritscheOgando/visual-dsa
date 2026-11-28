import { readFileSync } from "node:fs";

function mergeSort(a, lo, hi) { // @a:call
  if (lo >= hi) return; // @a:base
  const mid = (lo + hi) >> 1; // @a:split
  mergeSort(a, lo, mid); // @a:recurse
  mergeSort(a, mid + 1, hi); // @a:recurse
  merge(a, lo, mid, hi);
}

function merge(a, lo, mid, hi) {
  const left = a.slice(lo, mid + 1);
  const right = a.slice(mid + 1, hi + 1);
  let i = 0, j = 0, k = lo;
  while (i < left.length && j < right.length) {
    if (left[i] <= right[j]) { // @a:compare
      a[k] = left[i++]; // @a:take
    } else {
      a[k] = right[j++]; // @a:take
    }
    k++;
  }
  for (const x of [...left.slice(i), ...right.slice(j)]) a[k++] = x; // @a:rest
}

const [n, ...rest] = readFileSync(0, "utf8").trim().split(/\s+/).map(Number);
const a = rest.slice(0, n);
mergeSort(a, 0, n - 1);
console.log(a.join(" ")); // @a:end
