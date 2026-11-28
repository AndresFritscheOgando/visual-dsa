import { TraceBuilder } from "../../engine/builder";
import type { SettingValues } from "../../engine/module";
import type { StringSnapshot, StringStatic, VisualState } from "../../engine/types";
import { cleanString } from "../lcs/trace";

export const MAX_TEXT = 40;
export const MAX_PATTERN = 12;

/** Failure table: lps[i] = length of the longest proper prefix of p[0..i] that is also a suffix. */
export function failureTable(p: string): number[] {
  const lps = new Array<number>(p.length).fill(0);
  let len = 0;
  for (let i = 1; i < p.length; ) {
    if (p[i] === p[len]) lps[i++] = ++len;
    else if (len > 0) len = lps[len - 1];
    else lps[i++] = 0;
  }
  return lps;
}

export function kmpSearch(text: string, p: string): number[] {
  const lps = failureTable(p);
  const out: number[] = [];
  for (let i = 0, j = 0; i < text.length; ) {
    if (text[i] === p[j]) {
      i++;
      j++;
      if (j === p.length) {
        out.push(i - j);
        j = lps[j - 1];
      }
    } else if (j > 0) j = lps[j - 1];
    else i++;
  }
  return out;
}

/** Comparisons a naive search would spend on alignments from..to-1 (each until its first mismatch). */
function naiveCost(text: string, p: string, from: number, to: number): number {
  let cost = 0;
  for (let s = from; s < to; s++) {
    let k = 0;
    while (k < p.length && s + k < text.length && text[s + k] === p[k]) k++;
    cost += k + (k < p.length && s + k < text.length ? 1 : 0);
  }
  return cost;
}

export function trace(values: SettingValues) {
  const text = cleanString(values.text, "ABABDABACDABABCABAB", MAX_TEXT);
  const pat = cleanString(values.pattern, "ABABCABAB", MAX_PATTERN);
  const n = text.length;
  const m = pat.length;
  const st: StringStatic = {
    text: [...text],
    pattern: [...pat],
    aux: [{ label: "lps", cols: [...pat] }],
  };
  const T: VisualState[] = new Array(n).fill("idle");
  const P: VisualState[] = new Array(m).fill("idle");
  const lpsVals: string[] = new Array(m).fill("");
  const lpsStates: VisualState[] = new Array(m).fill("idle");
  const found = new Set<number>();
  let offset = 0;
  let markers: StringSnapshot["markers"] = [];
  const b = new TraceBuilder<StringSnapshot, StringStatic>("string", st);
  const snap = (): StringSnapshot => ({
    text: T.map((s, i) => (found.has(i) && s === "idle" ? "done" : s)),
    pattern: { offset, states: [...P] },
    windows: [],
    markers: markers.map((x) => ({ ...x })),
    aux: [{ values: [...lpsVals], states: [...lpsStates] }],
  });
  const emit = (
    anchor: string,
    caption: string,
    focus: number[],
    ops: { compares?: number; writes?: number; visits?: number } = {},
  ) => b.emit(snap(), { kind: anchor, anchor, caption, focus, ops });
  const reset = () => {
    T.fill("idle");
    P.fill("idle");
    lpsStates.fill("idle");
  };

  /* ---------- failure table ---------- */
  const lps = new Array<number>(m).fill(0);
  b.beginPhase("Build failure table");
  lpsVals[0] = "0";
  lpsStates[0] = "moving";
  markers = [{ label: "i", index: 0, row: "pattern", state: "special" }];
  emit(
    "lps-init",
    `First study the pattern alone. lps[i] is the length of the longest proper prefix of "${pat.slice(0, 1)}…" that is also a suffix. A single character has none: lps[0] = 0.`,
    [0],
    { writes: 1 },
  );
  let len = 0;
  for (let i = 1; i < m; ) {
    reset();
    P[i] = "active";
    P[len] = "active";
    markers = [
      { label: "i", index: i, row: "pattern", state: "special" },
      { label: "len", index: len, row: "pattern", state: "frontier" },
    ];
    if (pat[i] === pat[len]) {
      len++;
      lps[i] = len;
      lpsVals[i] = String(len);
      lpsStates[i] = "moving";
      emit(
        "lps-match",
        `p[${i}] = '${pat[i]}' matches p[${len - 1}]: the border grows, lps[${i}] = ${len} ("${pat.slice(0, len)}" is both a prefix and a suffix of "${pat.slice(0, i + 1)}").`,
        [i, len - 1],
        { compares: 1, writes: 1 },
      );
      i++;
    } else if (len > 0) {
      const back = lps[len - 1];
      lpsStates[len - 1] = "active";
      emit(
        "lps-fallback",
        `p[${i}] = '${pat[i]}' ≠ p[${len}] = '${pat[len]}': fall back to the next shorter border, len = lps[${len - 1}] = ${back}, and try again.`,
        [i, len],
        { compares: 1, visits: 1 },
      );
      len = back;
    } else {
      lps[i] = 0;
      lpsVals[i] = "0";
      lpsStates[i] = "moving";
      emit(
        "lps-zero",
        `p[${i}] = '${pat[i]}' ≠ p[0] = '${pat[0]}' and there is no shorter border to fall back to: lps[${i}] = 0.`,
        [i, 0],
        { compares: 1, writes: 1 },
      );
      i++;
    }
  }
  b.endPhase();

  /* ---------- search ---------- */
  const matches = kmpSearch(text, pat);
  let phaseNo = 0;
  const openSearchPhase = () => {
    b.beginPhase(
      phaseNo < matches.length
        ? `Search: match at ${matches[phaseNo]}`
        : matches.length
          ? "Search: rest of the text"
          : "Search: no match",
    );
  };
  openSearchPhase();
  reset();
  markers = [
    { label: "i", index: 0, row: "text", state: "special" },
    { label: "j", index: 0, row: "pattern", state: "special" },
  ];
  emit(
    "advance",
    `Now scan the text with i, keeping j characters of the pattern matched. i never moves backwards.`,
    [0],
  );
  let i = 0;
  let j = 0;
  let compares = 0;
  while (i < n) {
    reset();
    offset = i - j;
    for (let k = 0; k < j; k++) {
      T[offset + k] = "frontier";
      P[k] = "frontier";
    }
    T[i] = "active";
    P[j] = "active";
    markers = [
      { label: "i", index: i, row: "text", state: "special" },
      { label: "j", index: j, row: "pattern", state: "special" },
    ];
    compares++;
    if (text[i] === pat[j]) {
      T[i] = "frontier";
      P[j] = "frontier";
      i++;
      j++;
      if (j === m) {
        const at = i - m;
        for (let k = at; k < i; k++) found.add(k);
        for (let k = 0; k < m; k++) P[k] = "done";
        for (let k = at; k < i; k++) T[k] = "done";
        markers = [
          { label: "i", index: i, row: "text", state: "special" },
          { label: "j", index: j, row: "pattern", state: "special" },
        ];
        emit(
          "found",
          `'${text[i - 1]}' matches and all ${m} characters line up: match at index ${at}.`,
          range(at, i),
          { compares: 1 },
        );
        b.endPhase();
        phaseNo++;
        openSearchPhase();
        const next = lps[j - 1];
        lpsStates.fill("idle");
        lpsStates[j - 1] = "active";
        const saved = naiveCost(text, pat, at + 1, at + m - next) + next;
        const fromOffset = offset;
        j = next;
        offset = i - j;
        reset();
        lpsStates[m - 1] = "active";
        for (let k = 0; k < j; k++) {
          T[offset + k] = "frontier";
          P[k] = "frontier";
        }
        markers = [
          { label: "i", index: i, row: "text", state: "special" },
          { label: "j", index: j, row: "pattern", state: "special" },
        ];
        emit(
          "shift",
          j
            ? `To keep looking, slide the pattern by ${offset - fromOffset} (not 1): lps[${m - 1}] = ${j} says its last ${j} character${j > 1 ? "s" : ""} already match its start. That skips ${saved} comparison${saved === 1 ? "" : "s"} a naive search would redo.`
            : `To keep looking, slide the pattern all the way past the match: lps[${m - 1}] = 0, no end of it is also a start. That skips ${saved} comparison${saved === 1 ? "" : "s"} a naive search would redo.`,
          range(offset, offset + m),
          { visits: 1 },
        );
      } else {
        emit("match", `'${text[i - 1]}' = '${pat[j - 1]}': ${j} matched so far.`, [i - 1], {
          compares: 1,
        });
      }
    } else if (j > 0) {
      T[i] = "rejected";
      P[j] = "rejected";
      const next = lps[j - 1];
      const shift = j - next;
      const saved = naiveCost(text, pat, offset + 1, offset + shift) + next;
      lpsStates[j - 1] = "active";
      emit(
        "shift",
        `'${text[i]}' ≠ '${pat[j]}'. lps[${j - 1}] = ${next}: slide the pattern by ${shift} instead of 1${next ? `, keeping its first ${next} character${next > 1 ? "s" : ""} matched` : ""}. That saves ${saved} comparison${saved === 1 ? "" : "s"}.`,
        [i],
        { compares: 1, visits: 1 },
      );
      j = next;
    } else {
      T[i] = "rejected";
      P[0] = "rejected";
      emit(
        "advance",
        `'${text[i]}' ≠ '${pat[0]}' and nothing is matched: slide the pattern by one.`,
        [i],
        { compares: 1 },
      );
      i++;
    }
  }
  b.endPhase();
  reset();
  offset = Math.max(0, Math.min(n - m, i - j));
  markers = [];
  emit(
    "result",
    matches.length
      ? `End of text: "${pat}" occurs ${matches.length} time${matches.length > 1 ? "s" : ""}, at index ${matches.join(", ")}. ${compares} character comparisons for a ${n}-character text: i never went backwards.`
      : `End of text: "${pat}" does not occur. ${compares} character comparisons for ${n} characters.`,
    [],
  );
  return b.build(matches.length ? `Matches at ${matches.join(", ")}` : "No match");
}

function range(lo: number, hi: number): number[] {
  return Array.from({ length: Math.max(0, hi - lo) }, (_, k) => lo + k);
}
