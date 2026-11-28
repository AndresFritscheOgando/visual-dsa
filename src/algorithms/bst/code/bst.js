import { readFileSync } from "node:fs";

function insert(node, key) {
  if (node === null) return { key, left: null, right: null }; // @a:attach
  if (key < node.key) node.left = insert(node.left, key); // @a:insert-go
  else if (key > node.key) node.right = insert(node.right, key); // @a:insert-go
  // equal keys are ignored // @a:dup
  return node;
}

function search(node, key) {
  while (node !== null) {
    if (key === node.key) return true; // @a:found
    node = key < node.key ? node.left : node.right; // @a:search-go
  }
  return false; // @a:missing
}

function remove(node, key) {
  if (node === null) return null; // @a:missing
  if (key < node.key) node.left = remove(node.left, key); // @a:delete-go
  else if (key > node.key) node.right = remove(node.right, key); // @a:delete-go
  else {
    if (node.left === null) return node.right; // @a:unlink
    if (node.right === null) return node.left; // @a:unlink
    let succ = node.right;
    while (succ.left !== null) succ = succ.left; // @a:successor
    node.key = succ.key; // @a:successor
    node.right = remove(node.right, succ.key);
  }
  return node;
}

const inorder = (n, out = []) => (n ? (inorder(n.left, out), out.push(n.key), inorder(n.right, out)) : out);

const tok = readFileSync(0, "utf8").trim().split(/\s+/);
let root = null;
const out = [];
for (let i = 0; i < Number(tok[0]); i++) {
  const op = tok[1 + 2 * i], x = Number(tok[2 + 2 * i]);
  if (op === "i") root = insert(root, x);
  else if (op === "s") out.push(search(root, x) ? 1 : 0);
  else root = remove(root, x);
}
console.log([...out, ...inorder(root)].join(" "));
