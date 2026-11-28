import { ArrayModel, range } from "../../engine/arrayModel";
import { TraceBuilder } from "../../engine/builder";
import { resolveArray } from "../../engine/inputs";
import type { SettingValues } from "../../engine/module";
import type { ArraySnapshot, ArrayStatic } from "../../engine/types";

export const MAX = 63;

/** Heap sort with a synced heap-tree view above the array. */
export function trace(values: SettingValues) {
  const arr = resolveArray(values, MAX);
  const n = arr.length;
  const m = new ArrayModel(arr);
  const b = new TraceBuilder<ArraySnapshot, ArrayStatic>("array", {
    n,
    maxValue: Math.max(...arr),
    heapView: true,
  });
  let size = n;
  const snap = (marks: { label: string; slot: number; state: "special" | "active" }[] = []) =>
    m.snapshot(marks, size);

  b.emit(snap(), {
    kind: "start",
    anchor: "build",
    caption: `Heap sort ${n} values: the array IS a binary tree (children of i are 2i+1 and 2i+2).`,
  });

  const siftDown = (start: number): void => {
    let i = start;
    b.push(`siftDown(${start}, ${size})`);
    for (;;) {
      const l = 2 * i + 1;
      const r = 2 * i + 2;
      m.clear(["done"]);
      m.item(i).state = "special";
      const kids = [l, r].filter((c) => c < size);
      m.set(kids, "active");
      let largest = i;
      if (l < size && m.value(l) > m.value(largest)) largest = l;
      if (r < size && m.value(r) > m.value(largest)) largest = r;
      const kidText = kids.map((c) => m.value(c)).join(" and ");
      b.emit(snap([{ label: "i", slot: i, state: "special" }]), {
        kind: "compare",
        anchor: "compare",
        caption: kids.length
          ? `Compare ${m.value(i)} with its children ${kidText}.`
          : `${m.value(i)} is a leaf — nothing below it.`,
        ops: { compares: kids.length },
        focus: m.ids([i, ...kids]),
      });
      if (largest === i) {
        m.clear(["done"]);
        b.emit(snap(), {
          kind: "settled",
          anchor: "settled",
          caption: `${m.value(i)} is larger than its children — the heap property holds here.`,
          focus: m.ids([i]),
        });
        break;
      }
      m.set([i, largest], "moving");
      m.swap(i, largest);
      b.emit(snap([{ label: "i", slot: largest, state: "special" }]), {
        kind: "swap",
        anchor: "swap",
        caption: `Swap ${m.value(i)} up and ${m.value(largest)} down; keep sifting from position ${largest}.`,
        ops: { swaps: 1 },
        focus: m.ids([i, largest]),
      });
      i = largest;
    }
    m.clear(["done"]);
    b.pop();
  };

  b.beginPhase("Build max-heap");
  for (let i = (n >> 1) - 1; i >= 0; i--) {
    b.beginPhase(`Heapify subtree at ${i}`);
    b.emit(snap([{ label: "i", slot: i, state: "special" }]), {
      kind: "build",
      anchor: "build",
      caption: `Heapify the subtree rooted at position ${i} (value ${m.value(i)}).`,
      focus: m.ids([i]),
    });
    siftDown(i);
    b.endPhase();
  }
  b.endPhase();

  b.beginPhase("Extract maximums");
  for (let end = n - 1; end >= 1; end--) {
    b.beginPhase(`Extract → position ${end}`);
    m.set([0, end], "moving");
    const max = m.value(0);
    m.swap(0, end);
    size = end;
    m.item(end).state = "done";
    b.emit(snap(), {
      kind: "extract",
      anchor: "extract",
      caption: `The root ${max} is the maximum: swap it to position ${end}, where it's final. Heap shrinks to ${end}.`,
      ops: { swaps: 1 },
      focus: m.ids([0, end]),
    });
    m.clear(["done"]);
    b.emit(snap([{ label: "i", slot: 0, state: "special" }]), {
      kind: "restore",
      anchor: "restore",
      caption: `${m.value(0)} is now at the root — sift it down to restore the heap.`,
      focus: m.ids([0]),
    });
    siftDown(0);
    b.endPhase();
  }
  b.endPhase();
  size = 0;
  m.set(range(0, n - 1), "done");
  b.emit(snap(), { kind: "end", anchor: "end", caption: `Sorted! ${n} values.` });
  return b.build(`Sorted ${n} values`);
}
