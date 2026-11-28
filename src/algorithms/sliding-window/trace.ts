import { TraceBuilder } from "../../engine/builder";
import type { SettingValues } from "../../engine/module";
import type { StringSnapshot, StringStatic, VisualState } from "../../engine/types";
import { cleanString } from "../lcs/trace";

export const MAX_TEXT = 40;

/** Reference answer: [start, length] of the first longest substring without repeats. */
export function longestUnique(s: string): [number, number] {
  let best: [number, number] = [0, 0];
  const last = new Map<string, number>();
  let left = 0;
  for (let right = 0; right < s.length; right++) {
    const seen = last.get(s[right]);
    if (seen !== undefined && seen >= left) left = seen + 1;
    last.set(s[right], right);
    if (right - left + 1 > best[1]) best = [left, right - left + 1];
  }
  return best;
}

export function trace(values: SettingValues) {
  const text = cleanString(values.text, "abcabcbbpwwkew", MAX_TEXT);
  const n = text.length;
  const alphabet = [...new Set(text)].sort();
  const col = new Map(alphabet.map((ch, i) => [ch, i]));
  const st: StringStatic = { text: [...text], aux: [{ label: "last seen", cols: alphabet }] };
  const last = new Map<string, number>();
  const T: VisualState[] = new Array(n).fill("idle");
  const auxStates: VisualState[] = new Array(alphabet.length).fill("idle");
  let left = 0;
  let right = -1;
  let best: [number, number] = [0, -1];
  const b = new TraceBuilder<StringSnapshot, StringStatic>("string", st);

  /** Base look: dropped characters grey, the window teal, the rest idle. */
  const paint = () => {
    for (let k = 0; k < n; k++) T[k] = k < left ? "rejected" : k <= right ? "frontier" : "idle";
    alphabet.forEach((ch, k) => {
      const at = last.get(ch);
      auxStates[k] = at === undefined ? "idle" : at < left ? "rejected" : "visited";
    });
  };
  const snap = (): StringSnapshot => ({
    text: [...T],
    windows: [
      { label: "best", left: best[0], right: best[1], state: "done" },
      { label: "window", left, right, state: "frontier" },
    ],
    markers: [
      { label: "left", index: left, row: "text", state: "special" },
      ...(right >= 0
        ? [{ label: "right", index: right, row: "text" as const, state: "active" as VisualState }]
        : []),
    ],
    aux: [
      {
        values: alphabet.map((ch) => (last.has(ch) ? String(last.get(ch)) : "")),
        states: [...auxStates],
      },
    ],
  });
  const emit = (
    anchor: string,
    caption: string,
    focus: number[],
    ops: { compares?: number; writes?: number; visits?: number } = {},
  ) => b.emit(snap(), { kind: anchor, anchor, caption, focus, ops });

  paint();
  emit(
    "init",
    `Sliding window: keep a window [left, right] that never contains a repeated character, and remember where each character was last seen. Grow on the right; when a repeat shows up, jump left past it.`,
    [0],
  );
  b.beginPhase("Grow the window");
  for (let r = 0; r < n; r++) {
    const ch = text[r];
    right = r;
    paint();
    T[r] = "active";
    const k = col.get(ch)!;
    auxStates[k] = "active";
    const seen = last.get(ch);
    if (seen !== undefined && seen >= left) {
      b.endPhase();
      b.beginPhase(`Repeat '${ch}': left jumps to ${seen + 1}`);
      T[seen] = "rejected";
      emit(
        "repeat",
        `right = ${r}: '${ch}' was last seen at ${seen}, inside the window. The window can't hold it twice.`,
        [seen, r],
        { visits: 1, compares: 1 },
      );
      const from = left;
      left = seen + 1;
      paint();
      T[r] = "active";
      auxStates[k] = "active";
      emit(
        "shrink",
        `Jump left from ${from} straight to ${left}, past the old '${ch}'. Every window starting before ${left} would contain both copies, so none of them needs checking.`,
        range(left, r + 1),
      );
    } else {
      emit(
        "expand",
        seen === undefined
          ? `right = ${r}: '${ch}' hasn't been seen yet, so the window grows to include it.`
          : `right = ${r}: '${ch}' was last seen at ${seen}, already left of the window: it doesn't count. The window grows.`,
        range(left, r + 1),
        { visits: 1, compares: 1 },
      );
    }
    last.set(ch, r);
    paint();
    T[r] = "active";
    auxStates[k] = "moving";
    const len = r - left + 1;
    const better = len > best[1] - best[0] + 1;
    if (better) best = [left, r];
    emit(
      better ? "best" : "record",
      `Record last['${ch}'] = ${r}. Window "${text.slice(left, r + 1)}" has length ${len}${better ? ": a new best." : `, not longer than the best (${best[1] - best[0] + 1}).`}`,
      range(left, r + 1),
      { writes: better ? 2 : 1, compares: 1 },
    );
  }
  b.endPhase();
  b.beginPhase("Result");
  right = n - 1;
  paint();
  for (let k = best[0]; k <= best[1]; k++) T[k] = "done";
  const bestLen = best[1] - best[0] + 1;
  emit(
    "result",
    `right reached the end after ${n} moves. Longest substring without repeating characters: "${text.slice(best[0], best[1] + 1)}", length ${bestLen}, at index ${best[0]}. Each character entered the window once and left at most once: O(n).`,
    range(best[0], best[1] + 1),
  );
  b.endPhase();
  return b.build(`Longest "${text.slice(best[0], best[1] + 1)}" (${bestLen})`);
}

function range(lo: number, hi: number): number[] {
  return Array.from({ length: Math.max(0, hi - lo) }, (_, k) => lo + k);
}
