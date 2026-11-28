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

  m.set([0], "visited");
  b.emit(m.snapshot(), {
    kind: "start",
    anchor: "pick",
    caption: `Insertion sort ${n} values: grow a sorted prefix by inserting one value at a time.`,
  });

  for (let i = 1; i < n; i++) {
    const keyId = m.order[i];
    const key = m.items[keyId].value;
    b.beginPhase(`Insert ${key}`);
    m.items[keyId].state = "moving";
    let hole = i;
    b.emit(m.snapshot([{ label: "key", slot: hole, state: "moving" }]), {
      kind: "pick",
      anchor: "pick",
      caption: `Pick up key = ${key}. Everything to its left is already sorted.`,
      focus: m.ids(range(0, i)),
    });
    let j = i - 1;
    while (j >= 0) {
      const v = m.value(j);
      m.item(j).state = "active";
      const greater = v > key;
      b.emit(
        m.snapshot([
          { label: "key", slot: hole, state: "moving" },
          { label: "j", slot: j, state: "active" },
        ]),
        {
          kind: "compare",
          anchor: "compare",
          caption: greater
            ? `${v} > ${key} → shift ${v} one place right.`
            : `${v} ≤ ${key} → stop here.`,
          ops: { compares: 1 },
          focus: [keyId, m.order[j]],
        },
      );
      m.item(j).state = "visited";
      if (!greater) break;
      // Shift a[j] into the hole; the key hovers over the new hole.
      const shifted = m.order[j];
      m.place(shifted, hole);
      hole = j;
      m.items[keyId].slot = hole;
      m.order[hole] = keyId;
      b.emit(m.snapshot([{ label: "key", slot: hole, state: "moving" }]), {
        kind: "shift",
        anchor: "shift",
        caption: `Shift ${v} right to position ${hole + 1}.`,
        ops: { writes: 1 },
        focus: [keyId, shifted],
      });
      j--;
    }
    m.place(keyId, hole);
    m.items[keyId].state = "visited";
    b.emit(m.snapshot(), {
      kind: "insert",
      anchor: "insert",
      caption: `Drop ${key} into position ${hole}. The sorted prefix now has ${i + 1} values.`,
      ops: { writes: 1 },
      focus: m.ids(range(0, i)),
    });
    b.endPhase();
  }
  m.set(range(0, n - 1), "done");
  b.emit(m.snapshot(), { kind: "end", anchor: "end", caption: `Sorted! ${n} values.` });
  return b.build(`Sorted ${n} values`);
}
