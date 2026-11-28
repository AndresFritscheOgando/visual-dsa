import { readFileSync } from "node:fs";

function cycleStart(head) {
  let slow = head;
  let fast = head; // @a:init
  for (;;) {
    if (fast === null || fast.next === null) return null; // @a:no-cycle
    slow = slow.next;
    fast = fast.next.next; // @a:move
    if (slow === fast) break; // fast lapped slow // @a:meet
  }
  slow = head; // fast stays at the meeting point // @a:reset
  while (slow !== fast) {
    slow = slow.next;
    fast = fast.next; // @a:walk
  }
  return slow; // the cycle's entry // @a:entry,result
}

const d = readFileSync(0, "utf8").trim().split(/\s+/).map(Number);
const [n, entry] = d;
const nodes = d.slice(2, 2 + n).map((val) => ({ val, next: null }));
for (let i = 0; i + 1 < n; i++) nodes[i].next = nodes[i + 1];
if (entry >= 0) nodes[n - 1].next = nodes[entry];
console.log(nodes.indexOf(cycleStart(nodes[0])));
