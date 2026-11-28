import { ArrayModel, range } from "../../engine/arrayModel";
import { TraceBuilder } from "../../engine/builder";
import { resolveArray } from "../../engine/inputs";
import type { SettingValues } from "../../engine/module";
import type { ArraySnapshot, ArrayStatic } from "../../engine/types";

export const MAX = 64;

export function trace(values: SettingValues) {
  const arr = resolveArray(values, MAX);
  const n = arr.length;
  const m = new ArrayModel(arr);
  const b = new TraceBuilder<ArraySnapshot, ArrayStatic>("array", {
    n,
    maxValue: Math.max(...arr),
  });

  b.emit(m.snapshot(), {
    kind: "start",
    anchor: "pass",
    caption: `Bubble sort ${n} values: compare neighbours and swap them when they're out of order.`,
  });

  let sortedFrom = n;
  for (let pass = 0; pass < n - 1; pass++) {
    b.beginPhase(`Pass ${pass + 1}`);
    let swapped = false;
    m.clear();
    b.emit(m.snapshot(), {
      kind: "pass",
      anchor: "pass",
      caption: `Pass ${pass + 1}: bubble the largest remaining value to position ${n - 1 - pass}.`,
      focus: m.ids(range(0, n - 1 - pass)),
    });
    for (let j = 0; j < n - 1 - pass; j++) {
      m.clear();
      m.set([j, j + 1], "active");
      const x = m.value(j);
      const y = m.value(j + 1);
      b.emit(m.snapshot([{ label: "j", slot: j, state: "active" }]), {
        kind: "compare",
        anchor: "compare",
        caption: x > y ? `${x} > ${y} → out of order.` : `${x} ≤ ${y} → already in order.`,
        ops: { compares: 1 },
        focus: m.ids([j, j + 1]),
      });
      if (x > y) {
        m.set([j, j + 1], "moving");
        m.swap(j, j + 1);
        swapped = true;
        b.emit(m.snapshot([{ label: "j", slot: j, state: "active" }]), {
          kind: "swap",
          anchor: "swap",
          caption: `Swap → ${y}, ${x}. The larger value keeps bubbling right.`,
          ops: { swaps: 1 },
          focus: m.ids([j, j + 1]),
        });
      }
    }
    m.clear();
    sortedFrom = n - 1 - pass;
    m.set([sortedFrom], "done");
    if (!swapped) {
      m.set(range(0, n - 1), "done");
      b.emit(m.snapshot(), {
        kind: "early",
        anchor: "early",
        caption: `No swaps in this pass → the array is already sorted. Stop early.`,
      });
      b.endPhase();
      sortedFrom = 0;
      break;
    }
    b.emit(m.snapshot(), {
      kind: "settle",
      anchor: "settle",
      caption: `${m.value(sortedFrom)} has reached its final position.`,
      focus: m.ids([sortedFrom]),
    });
    b.endPhase();
  }
  m.set(range(0, n - 1), "done");
  b.emit(m.snapshot(), { kind: "end", anchor: "end", caption: `Sorted! ${n} values.` });
  return b.build(`Sorted ${n} values`);
}
