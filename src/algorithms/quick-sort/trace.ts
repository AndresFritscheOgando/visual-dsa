import { ArrayModel, range } from "../../engine/arrayModel";
import { TraceBuilder } from "../../engine/builder";
import { resolveArray } from "../../engine/inputs";
import type { SettingValues } from "../../engine/module";
import { createRng, randInt } from "../../engine/rng";
import type { ArrayMarker, ArraySnapshot, ArrayStatic } from "../../engine/types";

export const MAX = 128;

export function trace(values: SettingValues) {
  const arr = resolveArray(values, MAX);
  const n = arr.length;
  const strategy = String(values.pivot ?? "middle");
  const rng = createRng(Number(values.seed ?? 1) + 101);
  const m = new ArrayModel(arr);
  const b = new TraceBuilder<ArraySnapshot, ArrayStatic>("array", {
    n,
    maxValue: Math.max(...arr),
  });
  const snap = (markers: ArrayMarker[] = []) => m.snapshot(markers);

  const choose = (lo: number, hi: number): number => {
    switch (strategy) {
      case "last":
        return hi;
      case "first":
        return lo;
      case "random":
        return randInt(rng, lo, hi);
      case "median3": {
        const mid = (lo + hi) >> 1;
        const c = [lo, mid, hi].sort((x, y) => m.value(x) - m.value(y));
        return c[1];
      }
      default:
        return (lo + hi) >> 1;
    }
  };

  b.emit(snap(), {
    kind: "start",
    anchor: "call",
    caption: `Quicksort ${n} values: pick a pivot, partition around it, recurse on both sides.`,
  });

  const qs = (lo: number, hi: number, depth: number): void => {
    if (lo > hi) return;
    b.push(`quickSort(${lo}, ${hi})`);
    b.beginPhase(lo === hi ? `Base case [${lo}]` : `Partition [${lo}..${hi}]`);
    m.clear();
    m.setLevel(range(lo, hi), depth);
    const ids = m.ids(range(lo, hi));
    b.emit(snap(), {
      kind: "call",
      anchor: "call",
      caption: `quickSort(${lo}, ${hi}) — work on ${hi - lo + 1} value${hi > lo ? "s" : ""} at depth ${depth}.`,
      focus: ids,
    });
    if (lo === hi) {
      m.set([lo], "done");
      m.setLevel([lo], 0);
      b.emit(snap(), {
        kind: "base",
        anchor: "base",
        caption: `A single value (${m.value(lo)}) is already sorted — it settles into place.`,
        focus: ids,
      });
      b.endPhase();
      b.pop();
      return;
    }

    const p = choose(lo, hi);
    m.set([p], "special");
    if (p !== hi) m.swap(p, hi);
    const pivot = m.value(hi);
    b.emit(snap([{ label: "pivot", slot: hi, state: "special" }]), {
      kind: "pivot",
      anchor: "pivot",
      caption:
        p === hi
          ? `Pivot = ${pivot} (${strategyName(strategy)}), already at the end.`
          : `Pivot = ${pivot} (${strategyName(strategy)}) — move it to the end of the range.`,
      ops: { swaps: p === hi ? 0 : 1 },
      focus: ids,
    });

    let i = lo;
    for (let j = lo; j < hi; j++) {
      m.clear(["done", "special"]);
      m.set([j], "active");
      const marks: ArrayMarker[] = [
        { label: "i", slot: i, state: "frontier" },
        { label: "j", slot: j, state: "active" },
        { label: "pivot", slot: hi, state: "special" },
      ];
      const v = m.value(j);
      const less = v < pivot;
      b.emit(snap(marks), {
        kind: "compare",
        anchor: "compare",
        caption: less
          ? `${v} < ${pivot} → belongs on the left side.`
          : `${v} ≥ ${pivot} → stays on the right side.`,
        ops: { compares: 1 },
        focus: ids,
      });
      if (less) {
        const real = i !== j;
        if (real) {
          m.set([i, j], "moving");
          m.swap(i, j);
        }
        b.emit(
          snap([
            { label: "i", slot: i, state: "frontier" },
            { label: "pivot", slot: hi, state: "special" },
          ]),
          {
            kind: "swap",
            anchor: "swap",
            caption: real
              ? `Swap ${v} into the left side (position ${i}); i advances.`
              : `${v} is already on the left side; i advances.`,
            ops: { swaps: real ? 1 : 0 },
            focus: ids,
          },
        );
        i++;
      }
    }

    m.clear(["done", "special"]);
    m.set([hi, i], "moving");
    m.swap(i, hi);
    m.item(i).state = "done";
    m.setLevel([i], 0);
    b.emit(snap([{ label: "pivot", slot: i, state: "done" }]), {
      kind: "place",
      anchor: "place",
      caption: `Place pivot ${pivot} at index ${i}: everything left is smaller, everything right is ≥. It's final.`,
      ops: { swaps: 1 },
      focus: ids,
    });
    m.clear();

    if (lo <= i - 1) {
      b.emit(snap(), {
        kind: "recurse",
        anchor: "recurse",
        caption: `Recurse on the left part [${lo}..${i - 1}].`,
        focus: m.ids(range(lo, i - 1)),
      });
      qs(lo, i - 1, depth + 1);
    }
    if (i + 1 <= hi) {
      b.emit(snap(), {
        kind: "recurse",
        anchor: "recurse",
        caption: `Recurse on the right part [${i + 1}..${hi}].`,
        focus: m.ids(range(i + 1, hi)),
      });
      qs(i + 1, hi, depth + 1);
    }
    b.endPhase();
    b.pop();
  };

  qs(0, n - 1, 1);
  m.set(range(0, n - 1), "done");
  m.setLevel(range(0, n - 1), 0);
  b.emit(snap(), {
    kind: "end",
    anchor: "end",
    caption: `Sorted! ${n} values.`,
  });
  return b.build(`Sorted ${n} values`);
}

function strategyName(s: string): string {
  return (
    { last: "last element", first: "first element", random: "random", median3: "median of three" }[
      s
    ] ?? "middle element"
  );
}
