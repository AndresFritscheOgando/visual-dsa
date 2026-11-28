import { ArrayModel, range } from "../../engine/arrayModel";
import { TraceBuilder } from "../../engine/builder";
import { parseArray } from "../../engine/inputs";
import type { SettingValues } from "../../engine/module";
import { createRng, randInt } from "../../engine/rng";
import type { ArrayMarker, ArraySnapshot, ArrayStatic } from "../../engine/types";

export const MAX = 128;

/** Sorted array of distinct values. */
export function sortedDistinct(n: number, seed: number): number[] {
  const rng = createRng(seed);
  const out: number[] = [];
  let v = randInt(rng, 1, 4);
  for (let i = 0; i < n; i++) {
    out.push(v);
    v += randInt(rng, 1, 4);
  }
  return out;
}

export function resolveInput(values: SettingValues): { arr: number[]; target: number } {
  const seed = Number(values.seed ?? 1);
  let arr: number[];
  if (values.pattern === "custom") {
    arr = [...new Set(parseArray(String(values.custom ?? ""), MAX))].sort((x, y) => x - y);
    if (arr.length < 2) arr = sortedDistinct(16, seed);
  } else {
    arr = sortedDistinct(Math.min(MAX, Math.max(4, Number(values.size ?? 24))), seed);
  }
  const rng = createRng(seed + 17);
  let target: number;
  switch (values.target) {
    case "absent": {
      const present = new Set(arr);
      target = arr[randInt(rng, 0, arr.length - 1)] + 1;
      while (present.has(target)) target++;
      break;
    }
    case "custom":
      target = Number(values.value ?? arr[0]);
      break;
    default:
      target = arr[randInt(rng, 0, arr.length - 1)];
  }
  return { arr, target };
}

export function trace(values: SettingValues) {
  const { arr, target } = resolveInput(values);
  const n = arr.length;
  const m = new ArrayModel(arr);
  const b = new TraceBuilder<ArraySnapshot, ArrayStatic>("array", {
    n,
    maxValue: Math.max(...arr),
  });
  let lo = 0;
  let hi = n - 1;
  const marks = (mid?: number): ArrayMarker[] => {
    const out: ArrayMarker[] = [];
    if (lo <= hi) {
      out.push({ label: "lo", slot: lo, state: "frontier" });
      out.push({ label: "hi", slot: hi, state: "frontier" });
    }
    if (mid !== undefined) out.push({ label: "mid", slot: mid, state: "special" });
    return out;
  };

  b.emit(m.snapshot(marks()), {
    kind: "init",
    anchor: "init",
    caption: `Search for ${target} in ${n} sorted values. The answer, if present, is somewhere in [lo..hi].`,
  });

  let round = 0;
  let found = -1;
  while (lo <= hi) {
    round++;
    const mid = (lo + hi) >> 1;
    b.beginPhase(`Round ${round}: [${lo}..${hi}]`);
    m.clear(["rejected", "done"]);
    m.item(mid).state = "special";
    const v = m.value(mid);
    b.emit(m.snapshot(marks(mid)), {
      kind: "mid",
      anchor: "mid",
      caption: `mid = (${lo} + ${hi}) / 2 = ${mid}; a[mid] = ${v}.`,
      ops: { compares: 1 },
      focus: m.ids(range(lo, hi)),
    });
    if (v === target) {
      m.item(mid).state = "done";
      found = mid;
      b.emit(m.snapshot([{ label: "mid", slot: mid, state: "done" }]), {
        kind: "found",
        anchor: "found",
        caption: `${v} = ${target} → found at index ${mid} after ${round} probe${round > 1 ? "s" : ""}.`,
        focus: m.ids([mid]),
      });
      b.endPhase();
      break;
    }
    if (v < target) {
      m.set(range(lo, mid), "rejected");
      lo = mid + 1;
      b.emit(m.snapshot(marks()), {
        kind: "right",
        anchor: "right",
        caption: `${v} < ${target} → the target must be right of mid. Discard the left part; lo = ${lo}.`,
        focus: m.ids(range(Math.min(lo, n - 1), Math.max(lo, hi))),
      });
    } else {
      m.set(range(mid, hi), "rejected");
      hi = mid - 1;
      b.emit(m.snapshot(marks()), {
        kind: "left",
        anchor: "left",
        caption: `${v} > ${target} → the target must be left of mid. Discard the right part; hi = ${hi}.`,
        focus: m.ids(range(Math.max(0, lo), Math.max(0, Math.max(lo, hi)))),
      });
    }
    b.endPhase();
  }
  if (found < 0) {
    b.emit(m.snapshot(), {
      kind: "missing",
      anchor: "missing",
      caption: `lo > hi: the range is empty, so ${target} is not in the array (return −1). ${round} probes.`,
    });
  }
  return b.build(found >= 0 ? `Found at ${found}` : "Not found");
}
