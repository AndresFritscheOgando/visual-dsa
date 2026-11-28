import { readFileSync } from "node:fs";

class Node {
  constructor(val) {
    this.val = val;
    this.next = null;
  }
}

class LinkedList {
  constructor() {
    this.head = null; // @a:start
  }

  append(val) {
    const node = new Node(val); // @a:create
    if (this.head === null) {
      this.head = node; // @a:link-head
      return;
    }
    let curr = this.head;
    while (curr.next !== null) curr = curr.next; // @a:walk
    curr.next = node; // @a:link
  }

  prepend(val) {
    const node = new Node(val); // @a:create
    node.next = this.head; // @a:link
    this.head = node; // @a:link-head
  }

  // pos <= 0 prepends; a position past the end appends
  insert(val, pos) {
    if (pos <= 0 || this.head === null) return this.prepend(val);
    let prev = this.head;
    for (let k = 0; k < pos - 1 && prev.next !== null; k++) prev = prev.next; // @a:walk
    const node = new Node(val); // @a:create
    node.next = prev.next; // first keep the rest reachable // @a:link
    prev.next = node; // then re-point prev // @a:link
  }

  delete(val) {
    let prev = null;
    let curr = this.head;
    while (curr !== null) {
      if (curr.val === val) { // @a:found
        if (prev === null) this.head = curr.next; // @a:unlink
        else prev.next = curr.next; // @a:unlink
        return true;
      }
      prev = curr;
      curr = curr.next; // @a:walk
    }
    return false; // @a:missing
  }

  find(val) {
    let curr = this.head;
    for (let i = 0; curr !== null; i++) {
      if (curr.val === val) return i; // @a:found
      curr = curr.next; // @a:walk
    }
    return -1; // @a:missing
  }

  reverse() {
    let prev = null;
    let curr = this.head; // @a:reverse-start
    while (curr !== null) {
      const next = curr.next; // save it before breaking the link // @a:save-next
      curr.next = prev; // @a:flip
      prev = curr;
      curr = next; // @a:advance
    }
    this.head = prev; // @a:reverse-done
  }

  values() {
    const out = [];
    for (let c = this.head; c !== null; c = c.next) out.push(c.val);
    return out;
  }
}

const lines = readFileSync(0, "utf8").trim().split("\n");
const list = new LinkedList();
const out = [];
for (const line of lines.slice(1, 1 + Number(lines[0]))) {
  const [op, a, b] = line.trim().split(/\s+/);
  if (op === "append") list.append(Number(a));
  else if (op === "prepend") list.prepend(Number(a));
  else if (op === "insert") list.insert(Number(a), Number(b));
  else if (op === "delete") list.delete(Number(a));
  else if (op === "find") out.push(list.find(Number(a)));
  else list.reverse();
}
console.log([...out, ...list.values()].join(" "));
