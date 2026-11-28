import { ArrayModel, range } from "../../engine/arrayModel";
import { TraceBuilder } from "../../engine/builder";
import { resolveArray } from "../../engine/inputs";
import type { SettingValues } from "../../engine/module";
import type { ArrayMarker, ArraySnapshot, ArrayStatic } from "../../engine/types";

export const MAX = 128;

/**
 * Top-down merge sort. Each recursion level sinks its subarray one layer;
 * merging lifts values back up into sorted order — the split/merge tree in 3D.
 */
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
    anchor: "call",
    caption: `Merge sort ${n} values: split in half until single values remain, then merge sorted halves.`,
  });

  const sort = (lo: number, hi: number, depth: number): void => {
    b.push(`mergeSort(${lo}, ${hi})`);
    b.beginPhase(lo === hi ? `Single [${lo}]` : `Sort [${lo}..${hi}]`);
    m.setLevel(range(lo, hi), depth);
    const ids = m.ids(range(lo, hi));
    b.emit(m.snapshot(), {
      kind: "call",
      anchor: "call",
      caption: `mergeSort(${lo}, ${hi}) at depth ${depth}.`,
      focus: ids,
    });
    if (lo >= hi) {
      m.item(lo).state = "visited";
      b.emit(m.snapshot(), {
        kind: "base",
        anchor: "base",
        caption: `A single value (${m.value(lo)}) is trivially sorted.`,
        focus: ids,
      });
      b.endPhase();
      b.pop();
      return;
    }
    const mid = (lo + hi) >> 1;
    b.emit(m.snapshot([{ label: "mid", slot: mid, state: "special", level: depth }]), {
      kind: "split",
      anchor: "split",
      caption: `Split at mid = ${mid}: left [${lo}..${mid}], right [${mid + 1}..${hi}].`,
      focus: ids,
    });
    b.emit(m.snapshot(), {
      kind: "recurse",
      anchor: "recurse",
      caption: `Sort the left half [${lo}..${mid}] first.`,
      focus: m.ids(range(lo, mid)),
    });
    sort(lo, mid, depth + 1);
    b.emit(m.snapshot(), {
      kind: "recurse",
      anchor: "recurse",
      caption: `Now sort the right half [${mid + 1}..${hi}].`,
      focus: m.ids(range(mid + 1, hi)),
    });
    sort(mid + 1, hi, depth + 1);

    // Merge: both halves sit one layer below; values rise into slot k.
    b.beginPhase(`Merge [${lo}..${mid}] + [${mid + 1}..${hi}]`);
    const left = m.ids(range(lo, mid));
    const right = m.ids(range(mid + 1, hi));
    let i = 0;
    let j = 0;
    let k = lo;
    const final = depth === 0;
    const marks = (): ArrayMarker[] => {
      const out: ArrayMarker[] = [{ label: "k", slot: k, state: "moving", level: depth }];
      if (i < left.length)
        out.push({ label: "i", slot: m.items[left[i]].slot, state: "active", level: depth + 1 });
      if (j < right.length)
        out.push({ label: "j", slot: m.items[right[j]].slot, state: "active", level: depth + 1 });
      return out;
    };
    const take = (id: number, from: string) => {
      const it = m.items[id];
      it.state = "moving";
      m.place(id, k, depth);
      b.emit(m.snapshot(marks()), {
        kind: "take",
        anchor: "take",
        caption: `Write ${it.value} (from the ${from} half) into position ${k}.`,
        ops: { writes: 1 },
        focus: ids,
      });
      it.state = final ? "done" : "visited";
      k++;
    };
    while (i < left.length && j < right.length) {
      const a = m.items[left[i]];
      const c = m.items[right[j]];
      a.state = "active";
      c.state = "active";
      b.emit(m.snapshot(marks()), {
        kind: "compare",
        anchor: "compare",
        caption:
          a.value <= c.value
            ? `${a.value} ≤ ${c.value} → take ${a.value} from the left.`
            : `${a.value} > ${c.value} → take ${c.value} from the right.`,
        ops: { compares: 1 },
        focus: ids,
      });
      if (a.value <= c.value) {
        c.state = "visited";
        take(left[i++], "left");
      } else {
        a.state = "visited";
        take(right[j++], "right");
      }
    }
    if (i < left.length || j < right.length) {
      const restIds = i < left.length ? left.slice(i) : right.slice(j);
      const side = i < left.length ? "left" : "right";
      for (const id of restIds) {
        const it = m.items[id];
        it.state = "moving";
        m.place(id, k, depth);
        b.emit(m.snapshot(marks()), {
          kind: "rest",
          anchor: "rest",
          caption: `The other half is empty — copy the remaining ${side} value ${it.value} to position ${k}.`,
          ops: { writes: 1 },
          focus: ids,
        });
        it.state = final ? "done" : "visited";
        k++;
        if (side === "left") i++;
        else j++;
      }
    }
    b.emit(m.snapshot(), {
      kind: "merged",
      anchor: "rest",
      caption: `[${lo}..${hi}] is now sorted: ${m
        .values()
        .slice(lo, hi + 1)
        .join(", ")}${hi - lo > 10 ? "…" : ""}`.slice(0, 160),
      focus: ids,
    });
    b.endPhase();
    b.endPhase();
    b.pop();
  };

  sort(0, n - 1, 0);
  m.set(range(0, n - 1), "done");
  m.setLevel(range(0, n - 1), 0);
  b.emit(m.snapshot(), { kind: "end", anchor: "end", caption: `Sorted! ${n} values.` });
  return b.build(`Sorted ${n} values`);
}
