import { readFileSync } from "node:fs";

const h = (n) => (n ? n.height : 0);
const update = (n) => { n.height = 1 + Math.max(h(n.left), h(n.right)); };

function rotateRight(y) {
  const x = y.left;
  y.left = x.right;
  x.right = y;
  update(y);
  update(x);
  return x;
}

function rotateLeft(x) {
  const y = x.right;
  x.right = y.left;
  y.left = x;
  update(x);
  update(y);
  return y;
}

function insert(node, key) {
  if (node === null) return { key, left: null, right: null, height: 1 }; // @a:attach
  if (key < node.key) node.left = insert(node.left, key); // @a:go
  else if (key > node.key) node.right = insert(node.right, key); // @a:go
  else return node;
  update(node); // @a:height
  const b = h(node.left) - h(node.right);
  if (b > 1 && key < node.left.key) return rotateRight(node); // @a:rotate-right
  if (b < -1 && key > node.right.key) return rotateLeft(node); // @a:rotate-left
  if (b > 1 && key > node.left.key) { // @a:rotate-lr
    node.left = rotateLeft(node.left); // @a:rotate-lr
    return rotateRight(node);
  }
  if (b < -1 && key < node.right.key) { // @a:rotate-rl
    node.right = rotateRight(node.right); // @a:rotate-rl
    return rotateLeft(node);
  }
  return node;
}

const preorder = (n, out = []) => (n ? (out.push(n.key), preorder(n.left, out), preorder(n.right, out)) : out);

const [n, ...vals] = readFileSync(0, "utf8").trim().split(/\s+/).map(Number);
let root = null;
for (const x of vals.slice(0, n)) root = insert(root, x);
console.log(preorder(root).join(" "));
