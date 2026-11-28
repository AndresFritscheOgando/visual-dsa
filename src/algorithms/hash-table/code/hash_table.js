import { readFileSync } from "node:fs";

function simpleHash(key) {
  let h = 0;
  for (const c of key) h += c.charCodeAt(0); // @a:hash
  return h;
}

class HashTable {
  constructor(capacity, resize = true) {
    this.buckets = Array.from({ length: capacity }, () => []);
    this.size = 0;
    this.canResize = resize;
  }

  bucketOf(key) {
    return this.buckets[simpleHash(key) % this.buckets.length]; // @a:hash,probe
  }

  put(key, value) {
    const chain = this.bucketOf(key);
    for (const entry of chain) {
      if (entry.key === key) { // @a:chain
        entry.value = value; // @a:update
        return;
      }
    }
    chain.push({ key, value }); // @a:insert
    this.size++;
    if (this.canResize && this.size > 0.75 * this.buckets.length) this.resize(); // @a:resize
  }

  get(key) {
    for (const entry of this.bucketOf(key)) {
      if (entry.key === key) return entry.value; // @a:chain,found
    }
    return undefined; // @a:missing
  }

  delete(key) {
    const chain = this.bucketOf(key);
    for (let i = 0; i < chain.length; i++) {
      if (chain[i].key === key) { // @a:chain
        chain.splice(i, 1); // @a:remove
        this.size--;
        return true;
      }
    }
    return false; // @a:missing
  }

  resize() {
    const old = this.buckets;
    this.buckets = Array.from({ length: 2 * old.length }, () => []); // @a:resize
    for (const chain of old) {
      for (const entry of chain) this.bucketOf(entry.key).push(entry); // new capacity, new bucket // @a:rehash
    }
  }
}

const lines = readFileSync(0, "utf8").trim().split("\n");
const [cap, resize, q] = lines[0].trim().split(/\s+/).map(Number);
const table = new HashTable(cap, resize === 1);
const out = [];
for (const line of lines.slice(1, 1 + q)) {
  const [op, key, value] = line.trim().split(/\s+/);
  if (op === "put") table.put(key, Number(value));
  else if (op === "get") out.push(table.get(key) ?? -1);
  else table.delete(key);
}
out.push(table.buckets.length);
for (const chain of table.buckets) for (const e of chain) out.push(`${e.key}=${e.value}`);
console.log(out.join(" "));
