import { readFileSync } from "node:fs";

function siftDown(a, i, size) {
  for (;;) {
    let largest = i;
    const l = 2 * i + 1, r = 2 * i + 2;
    if (l < size && a[l] > a[largest]) largest = l; // @a:compare
    if (r < size && a[r] > a[largest]) largest = r; // @a:compare
    if (largest === i) return; // @a:settled
    [a[i], a[largest]] = [a[largest], a[i]]; // @a:swap
    i = largest;
  }
}

function heapSort(a) {
  const n = a.length;
  for (let i = (n >> 1) - 1; i >= 0; i--) siftDown(a, i, n); // @a:build
  for (let end = n - 1; end >= 1; end--) {
    [a[0], a[end]] = [a[end], a[0]]; // @a:extract
    siftDown(a, 0, end); // @a:restore
  }
}

const [n, ...rest] = readFileSync(0, "utf8").trim().split(/\s+/).map(Number);
const a = rest.slice(0, n);
heapSort(a);
console.log(a.join(" ")); // @a:end
