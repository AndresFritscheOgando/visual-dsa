import { readFileSync } from "node:fs";

function insertionSort(a) {
  for (let i = 1; i < a.length; i++) {
    const key = a[i]; // @a:pick
    let j = i - 1;
    while (j >= 0 && a[j] > key) { // @a:compare
      a[j + 1] = a[j]; // @a:shift
      j--;
    }
    a[j + 1] = key; // @a:insert
  }
}

const [n, ...rest] = readFileSync(0, "utf8").trim().split(/\s+/).map(Number);
const a = rest.slice(0, n);
insertionSort(a);
console.log(a.join(" ")); // @a:end
