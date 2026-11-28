import { readFileSync } from "node:fs";

function failureTable(p) {
  const lps = new Array(p.length).fill(0);
  let len = 0;
  let i = 1; // @a:lps-init
  while (i < p.length) {
    if (p[i] === p[len]) {
      len++;
      lps[i] = len; // @a:lps-match
      i++;
    } else if (len > 0) {
      len = lps[len - 1]; // try the next shorter border // @a:lps-fallback
    } else {
      lps[i] = 0; // @a:lps-zero
      i++;
    }
  }
  return lps;
}

function kmpSearch(text, p) {
  const lps = failureTable(p);
  const found = [];
  let i = 0;
  let j = 0;
  while (i < text.length) {
    if (text[i] === p[j]) {
      i++;
      j++; // @a:match
      if (j === p.length) {
        found.push(i - j); // @a:found
        j = lps[j - 1]; // keep the overlap, slide on // @a:shift
      }
    } else if (j > 0) {
      j = lps[j - 1]; // slide the pattern, i stays // @a:shift
    } else {
      i++; // @a:advance
    }
  }
  return found; // @a:result
}

const [text, p] = readFileSync(0, "utf8").trim().split(/\s+/);
const found = kmpSearch(text, p);
console.log(found.length ? found.join(" ") : "-1");
