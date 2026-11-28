import { TraceBuilder } from "../../engine/builder";
import type { SettingValues } from "../../engine/module";
import { TableModel } from "../../engine/tableModel";
import type { TableSnapshot, TableStatic } from "../../engine/types";

export const MAX_LEN = 12;

/** Keep visible characters only (no spaces), at most `max`. */
export function cleanString(raw: unknown, fallback: string, max: number): string {
  const s = String(raw ?? "")
    .replace(/\s+/g, "")
    .slice(0, max);
  return s.length ? s : fallback;
}

export function trace(values: SettingValues) {
  const A = cleanString(values.a, "ABCBDAB", MAX_LEN);
  const B = cleanString(values.b, "BDCABA", MAX_LEN);
  const n = A.length;
  const m = B.length;
  const st: TableStatic = {
    rows: n + 1,
    cols: m + 1,
    rowHeaders: ["Ø", ...A],
    colHeaders: ["Ø", ...B],
    rowTitle: "A",
    colTitle: "B",
    resultLabel: "LCS",
  };
  const t = new TableModel(st);
  const b = new TraceBuilder<TableSnapshot, TableStatic>("table", st);
  const emit = (
    anchor: string,
    caption: string,
    focus: number[],
    ops: { compares?: number; writes?: number; visits?: number } = {},
  ) => b.emit(t.snapshot(), { kind: anchor, anchor, caption, focus, ops });

  for (let i = 0; i <= n; i++) t.set(i, 0, 0);
  for (let j = 0; j <= m; j++) t.set(0, j, 0);
  emit(
    "base",
    `dp[i][j] is the length of the longest common subsequence of A's first i letters and B's first j letters. An empty prefix shares nothing: row 0 and column 0 are 0.`,
    [],
    { writes: n + m + 1 },
  );

  for (let i = 1; i <= n; i++) {
    b.beginPhase(`Fill row ${i} (${A[i - 1]})`);
    for (let j = 1; j <= m; j++) {
      t.clear();
      t.rowStates[i] = "active";
      t.colStates[j] = "active";
      t.state(i, j, "moving");
      const here = t.id(i, j);
      if (A[i - 1] === B[j - 1]) {
        const d = t.get(i - 1, j - 1);
        t.state(i - 1, j - 1, "active");
        t.arrows = [{ from: t.id(i - 1, j - 1), to: here }];
        t.set(i, j, d + 1);
        t.rowStates[i] = "special";
        t.colStates[j] = "special";
        emit(
          "match",
          `'${A[i - 1]}' = '${B[j - 1]}': both prefixes end in the same letter, so extend the diagonal answer: ${d} + 1 = ${d + 1}.`,
          t.row(i),
          { compares: 1, visits: 1, writes: 1 },
        );
      } else {
        const up = t.get(i - 1, j);
        const left = t.get(i, j - 1);
        t.state(i - 1, j, "active");
        t.state(i, j - 1, "active");
        t.arrows = [
          { from: t.id(i - 1, j), to: here },
          { from: t.id(i, j - 1), to: here },
        ];
        const best = Math.max(up, left);
        t.set(i, j, best);
        emit(
          "skip",
          `'${A[i - 1]}' ≠ '${B[j - 1]}': one of the two letters isn't used. Take the better of dropping it from A (up: ${up}) or from B (left: ${left}) = ${best}.`,
          t.row(i),
          { compares: 2, visits: 2, writes: 1 },
        );
      }
    }
    b.endPhase();
  }

  t.clear([]);
  b.beginPhase("Trace back");
  let i = n;
  let j = m;
  const total = t.get(n, m);
  t.state(n, m, "special");
  emit(
    "traceback",
    `The bottom-right cell holds the answer: length ${total}. Walk back from it to recover one such subsequence.`,
    [t.id(n, m)],
    { visits: 1 },
  );
  while (i > 0 && j > 0) {
    t.clear();
    const here = t.id(i, j);
    t.state(i, j, "done");
    if (A[i - 1] === B[j - 1]) {
      t.result.unshift(A[i - 1]);
      t.rowStates[i] = "done";
      t.colStates[j] = "done";
      t.arrows = [{ from: here, to: t.id(i - 1, j - 1) }];
      emit(
        "traceback",
        `'${A[i - 1]}' matches in both strings: it is part of the subsequence. Step diagonally.`,
        [here, t.id(i - 1, j - 1)],
        { compares: 1, visits: 1 },
      );
      i--;
      j--;
    } else {
      const up = t.get(i - 1, j);
      const left = t.get(i, j - 1);
      const goUp = up >= left;
      t.arrows = [{ from: here, to: goUp ? t.id(i - 1, j) : t.id(i, j - 1) }];
      emit(
        "traceback",
        goUp
          ? `No match here; up (${up}) ≥ left (${left}), so this value came from above. Step up.`
          : `No match here; left (${left}) > up (${up}), so this value came from the left. Step left.`,
        [here],
        { compares: 2, visits: 2 },
      );
      if (goUp) i--;
      else j--;
    }
  }
  t.clear();
  if (i >= 0 && j >= 0) t.state(i, j, "done");
  const lcs = t.result.join("");
  emit(
    "result",
    total
      ? `Reached the empty prefix. Longest common subsequence: "${lcs}" (length ${total}), read in order along the path.`
      : `The strings share no letter at all: the longest common subsequence is empty.`,
    [],
  );
  b.endPhase();
  return b.build(total ? `LCS "${lcs}" (${total})` : "No common letters");
}
