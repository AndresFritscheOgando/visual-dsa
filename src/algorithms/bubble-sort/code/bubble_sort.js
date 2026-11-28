import { readFileSync } from "node:fs";

function bubbleSort(a) {
  const n = a.length;
  for (let pass = 0; pass < n - 1; pass++) { // @a:pass
    let swapped = false;
    for (let j = 0; j < n - 1 - pass; j++) {
      if (a[j] > a[j + 1]) { // @a:compare
        [a[j], a[j + 1]] = [a[j + 1], a[j]]; // @a:swap
        swapped = true;
      }
    }
    if (!swapped) break; // @a:early
    // a[n - 1 - pass] is now in its final place // @a:settle
  }
}

const [n, ...rest] = readFileSync(0, "utf8").trim().split(/\s+/).map(Number);
const a = rest.slice(0, n);
bubbleSort(a);
console.log(a.join(" ")); // @a:end
