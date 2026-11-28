import { readFileSync } from "node:fs";

// map: key -> node; list: most recent at head, least recent at tail
class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map(); // @a:init
    this.head = null;
    this.tail = null;
  }

  get(key) {
    const node = this.map.get(key); // O(1), no list walk // @a:lookup
    if (node === undefined) return -1; // @a:miss
    if (node !== this.head) this.moveToFront(node); // @a:hit
    return node.value;
  }

  put(key, value) {
    let node = this.map.get(key); // @a:lookup
    if (node !== undefined) {
      node.value = value; // @a:update
      if (node !== this.head) this.moveToFront(node);
      return;
    }
    if (this.map.size === this.capacity) {
      const lru = this.tail;
      this.unlink(lru);
      this.map.delete(lru.key); // @a:evict
    }
    node = { key, value, prev: null, next: null };
    this.map.set(key, node); // @a:insert
    this.pushFront(node);
  }

  moveToFront(node) {
    this.unlink(node);
    this.pushFront(node);
  }

  // O(1) because the node knows its prev
  unlink(node) {
    if (node.prev !== null) node.prev.next = node.next; // @a:unlink
    else this.head = node.next;
    if (node.next !== null) node.next.prev = node.prev; // @a:unlink
    else this.tail = node.prev;
  }

  pushFront(node) {
    node.prev = null;
    node.next = this.head; // @a:to-head
    if (this.head !== null) this.head.prev = node; // @a:to-head
    this.head = node; // @a:to-head
    if (this.tail === null) this.tail = node;
  }

  keys() {
    const out = [];
    for (let n = this.head; n !== null; n = n.next) out.push(n.key);
    return out;
  }
}

const lines = readFileSync(0, "utf8").trim().split("\n");
const [cap, q] = lines[0].trim().split(/\s+/).map(Number);
const cache = new LRUCache(cap);
const out = [];
for (const line of lines.slice(1, 1 + q)) {
  const [op, k, v] = line.trim().split(/\s+/).map((x, i) => (i ? Number(x) : x));
  if (op === "put") cache.put(k, v);
  else out.push(cache.get(k));
}
console.log([...out, ...cache.keys()].join(" "));
