import { readFileSync } from "node:fs";

class Node {
  constructor() {
    this.children = new Map();
    this.end = false;
  }
}

function insert(root, word) {
  let node = root; // @a:walk
  for (const c of word) {
    if (!node.children.has(c)) node.children.set(c, new Node()); // @a:create
    node = node.children.get(c); // @a:walk
  }
  if (node.end) return false; // @a:dup
  node.end = true; // @a:mark-end
  return true;
}

function walk(root, word) {
  let node = root;
  for (const c of word) {
    if (!node.children.has(c)) return null; // @a:missing
    node = node.children.get(c);
  }
  return node;
}

function search(root, word) {
  const node = walk(root, word);
  if (node !== null && node.end) return true; // @a:found
  return false; // missing letter, or no word ends here // @a:not-word
}

function startsWith(root, prefix) {
  return walk(root, prefix) !== null; // no end-of-word check // @a:prefix-yes
}

function count(node) {
  let n = 0;
  for (const child of node.children.values()) n += 1 + count(child);
  return n;
}

const t = readFileSync(0, "utf8").trim().split(/\s+/);
const q = Number(t[0]);
const root = new Node();
const out = [];
for (let i = 0; i < q; i++) {
  const op = t[1 + 2 * i];
  const word = t[2 + 2 * i];
  if (op === "insert") insert(root, word);
  else if (op === "search") out.push(search(root, word) ? 1 : 0);
  else out.push(startsWith(root, word) ? 1 : 0);
}
out.push(count(root));
console.log(out.join(" "));
