import { TraceBuilder } from "../../engine/builder";
import type { SettingValues } from "../../engine/module";
import { TableModel } from "../../engine/tableModel";
import type { TableSnapshot, TableStatic } from "../../engine/types";

export const DEFAULT_ITEMS = "1:1, 3:4, 4:5, 5:7";
export const MAX_ITEMS = 8;
export const MAX_CAPACITY = 15;

export interface Item {
  w: number;
  v: number;
}

/** Parse "1:1, 3:4" (weight:value pairs). Weights clamp to 1–15, values to 1–99. */
export function parseItems(text: string): Item[] {
  const out: Item[] = [];
  for (const m of text.matchAll(/(\d+)\s*[:x/]\s*(\d+)/g)) {
    out.push({
      w: Math.min(MAX_CAPACITY, Math.max(1, Number(m[1]))),
      v: Math.min(99, Math.max(1, Number(m[2]))),
    });
  }
  return out.slice(0, MAX_ITEMS);
}

export function trace(values: SettingValues) {
  let items = parseItems(String(values.items ?? DEFAULT_ITEMS));
  if (items.length === 0) items = parseItems(DEFAULT_ITEMS);
  const W = Math.min(MAX_CAPACITY, Math.max(1, Number(values.capacity ?? 7)));
  const n = items.length;
  const label = (k: number) => `${items[k - 1].w}:${items[k - 1].v}`;
  const st: TableStatic = {
    rows: n + 1,
    cols: W + 1,
    rowHeaders: ["–", ...items.map((_, k) => label(k + 1))],
    colHeaders: Array.from({ length: W + 1 }, (_, c) => String(c)),
    rowTitle: "item w:v",
    colTitle: "capacity",
    resultLabel: "take",
  };
  const t = new TableModel(st);
  const b = new TraceBuilder<TableSnapshot, TableStatic>("table", st);
  const emit = (
    anchor: string,
    caption: string,
    focus: number[],
    ops: { compares?: number; writes?: number; visits?: number } = {},
  ) => b.emit(t.snapshot(), { kind: anchor, anchor, caption, focus, ops });

  for (let c = 0; c <= W; c++) t.set(0, c, 0);
  emit(
    "base",
    `dp[k][c] is the best value using only the first k items with capacity c. With no items at all, every capacity is worth 0.`,
    [],
    { writes: W + 1 },
  );

  for (let k = 1; k <= n; k++) {
    const { w, v } = items[k - 1];
    b.beginPhase(`Consider item ${k} (w ${w}, v ${v})`);
    for (let c = 0; c <= W; c++) {
      t.clear();
      t.rowStates[k] = "active";
      t.colStates[c] = "active";
      t.state(k, c, "moving");
      const here = t.id(k, c);
      const skip = t.get(k - 1, c);
      t.state(k - 1, c, "active");
      if (w > c) {
        t.arrows = [{ from: t.id(k - 1, c), to: here }];
        t.set(k, c, skip);
        emit(
          "no-fit",
          `Item ${k} weighs ${w}, more than capacity ${c}: it can't be taken. Keep the best without it: ${skip}.`,
          t.row(k),
          { compares: 1, visits: 1, writes: 1 },
        );
        continue;
      }
      const rest = t.get(k - 1, c - w);
      const take = v + rest;
      t.state(k - 1, c - w, "active");
      t.arrows = [
        { from: t.id(k - 1, c), to: here },
        { from: t.id(k - 1, c - w), to: here },
      ];
      const best = Math.max(skip, take);
      t.set(k, c, best);
      emit(
        "choose",
        `Capacity ${c}: skip item ${k} → ${skip} (above), or take it → ${v} + ${rest} (best for the ${c - w} capacity left) = ${take}. ${take > skip ? "Take it" : take === skip ? "A tie: keep skipping" : "Skip it"}: ${best}.`,
        t.row(k),
        { compares: 2, visits: 2, writes: 1 },
      );
    }
    b.endPhase();
  }

  t.clear([]);
  b.beginPhase("Trace back");
  let c = W;
  const total = t.get(n, W);
  t.state(n, W, "special");
  emit(
    "traceback",
    `The bottom-right cell is the answer: value ${total} with capacity ${W}. Walk back up to see which items made it.`,
    [t.id(n, W)],
    { visits: 1 },
  );
  for (let k = n; k >= 1; k--) {
    t.clear();
    const here = t.id(k, c);
    t.state(k, c, "done");
    const taken = t.get(k, c) !== t.get(k - 1, c);
    if (taken) {
      const { w } = items[k - 1];
      t.rowStates[k] = "done";
      t.result.unshift(`#${k} ${label(k)}`);
      t.arrows = [{ from: here, to: t.id(k - 1, c - w) }];
      emit(
        "traceback",
        `dp[${k}][${c}] = ${t.get(k, c)} differs from the cell above (${t.get(k - 1, c)}): item ${k} was taken. Jump left by its weight ${w}.`,
        [here, t.id(k - 1, c - w)],
        { compares: 1, visits: 2 },
      );
      c -= w;
    } else {
      t.rowStates[k] = "rejected";
      t.arrows = [{ from: here, to: t.id(k - 1, c) }];
      emit(
        "traceback",
        `dp[${k}][${c}] equals the cell above: item ${k} was skipped. Step straight up.`,
        [here, t.id(k - 1, c)],
        { compares: 1, visits: 2 },
      );
    }
  }
  t.clear();
  t.state(0, c, "done");
  const chosen = t.result.length;
  emit(
    "result",
    chosen
      ? `Best value ${total}: take ${t.result.join(", ")} (total weight ${W - c} of ${W}).`
      : `No item fits in capacity ${W}: the best value is 0.`,
    [],
  );
  b.endPhase();
  return b.build(`Best value ${total}`);
}
