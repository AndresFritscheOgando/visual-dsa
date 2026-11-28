import { createRng, randInt, shuffle } from "./rng";

export const PATTERNS = [
  { value: "random", label: "Random" },
  { value: "sorted", label: "Sorted" },
  { value: "reversed", label: "Reversed" },
  { value: "nearly", label: "Nearly sorted" },
  { value: "few", label: "Few unique" },
  { value: "custom", label: "Custom…" },
];

/** Generate an array of `n` values in [1, 99] following a pattern. */
export function makeArray(n: number, pattern: string, seed: number): number[] {
  const rng = createRng(seed);
  const base = Array.from({ length: n }, (_, i) => Math.max(1, Math.round(((i + 1) / n) * 95)));
  switch (pattern) {
    case "sorted":
      return base;
    case "reversed":
      return base.reverse();
    case "nearly": {
      const a = [...base];
      const swaps = Math.max(1, Math.floor(n / 8));
      for (let k = 0; k < swaps; k++) {
        const i = randInt(rng, 0, n - 2);
        [a[i], a[i + 1]] = [a[i + 1], a[i]];
      }
      return a;
    }
    case "few": {
      const vals = [15, 40, 65, 90];
      return Array.from({ length: n }, () => vals[randInt(rng, 0, vals.length - 1)]);
    }
    default:
      return shuffle(rng, base);
  }
}

/** Parse "5, 3, 8 1" → [5,3,8,1]. Values clamped to [1, 999]; at most `max` items. */
export function parseArray(text: string, max: number): number[] {
  return text
    .split(/[\s,;]+/)
    .map((s) => Number.parseInt(s, 10))
    .filter((x) => Number.isFinite(x))
    .map((x) => Math.min(999, Math.max(1, Math.abs(x))))
    .slice(0, max);
}

/** Resolve array settings (size/pattern/seed/custom) into concrete values. */
export function resolveArray(
  values: Record<string, string | number>,
  max: number,
  fallbackSize = 16,
): number[] {
  if (values.pattern === "custom") {
    const parsed = parseArray(String(values.custom ?? ""), max);
    if (parsed.length >= 2) return parsed;
  }
  const n = Math.min(max, Math.max(2, Number(values.size ?? fallbackSize)));
  const pattern = values.pattern === "custom" ? "random" : String(values.pattern ?? "random");
  return makeArray(n, pattern, Number(values.seed ?? 1));
}

/* ---------- Text operation sequences (trie, linked list, hash table, LRU cache) ---------- */

/** One argument slot: a whole number, a word, or a literal keyword (e.g. "at"). */
export type ArgKind = "int" | "word" | { literal: string };

export interface OpGrammar {
  /** Canonical verb → accepted argument shapes (first match wins) and aliases. */
  [verb: string]: { shapes: ArgKind[][]; aliases?: string[] };
}

export interface ParsedOp {
  op: string;
  /** Arguments in order, literals dropped. */
  args: (string | number)[];
}

export interface ParsedOps {
  ops: ParsedOp[];
  /** Entries that could not be read, as typed. */
  skipped: string[];
  /** True when entries past the cap were dropped. */
  truncated: boolean;
}

export interface OpLimits {
  maxOps: number;
  /** Longest accepted word (longer words are cut). */
  maxWord?: number;
  /** Allowed word characters (default letters and digits). */
  wordPattern?: RegExp;
  /** Integer range (values are clamped, like typed arrays). */
  min?: number;
  max?: number;
}

/**
 * Parse "insert cat, search ca" / "append 4, insert 6 at 2" against a grammar.
 * Same policy as typed arrays: unreadable entries are skipped (and reported),
 * numbers are clamped, and at most `maxOps` entries are kept.
 */
export function parseOpSequence(text: string, grammar: OpGrammar, lim: OpLimits): ParsedOps {
  const verbs = new Map<string, string>();
  for (const [verb, g] of Object.entries(grammar)) {
    verbs.set(verb, verb);
    for (const a of g.aliases ?? []) verbs.set(a, verb);
  }
  const wordRe = lim.wordPattern ?? /^[a-z0-9]+$/;
  const min = lim.min ?? 0;
  const max = lim.max ?? 999;
  const ops: ParsedOp[] = [];
  const skipped: string[] = [];
  let truncated = false;
  for (const raw of text.split(/[,;\n]+/)) {
    const entry = raw.trim();
    if (!entry) continue;
    const [first, ...rest] = entry.toLowerCase().split(/[\s:]+/);
    const verb = verbs.get(first);
    const shapes = verb ? grammar[verb].shapes : [];
    let args: (string | number)[] | null = null;
    for (const shape of shapes) {
      args = matchShape(rest, shape, wordRe, lim.maxWord, min, max);
      if (args) break;
    }
    if (!verb || !args) {
      skipped.push(entry);
      continue;
    }
    if (ops.length >= lim.maxOps) {
      truncated = true;
      continue;
    }
    ops.push({ op: verb, args });
  }
  return { ops, skipped, truncated };
}

function matchShape(
  tokens: string[],
  shape: ArgKind[],
  wordRe: RegExp,
  maxWord: number | undefined,
  min: number,
  max: number,
): (string | number)[] | null {
  if (tokens.length !== shape.length) return null;
  const out: (string | number)[] = [];
  for (let i = 0; i < shape.length; i++) {
    const kind = shape[i];
    const tok = tokens[i];
    if (kind === "int") {
      if (!/^-?\d+$/.test(tok)) return null;
      out.push(Math.min(max, Math.max(min, Number.parseInt(tok, 10))));
    } else if (kind === "word") {
      if (!wordRe.test(tok)) return null;
      out.push(maxWord ? tok.slice(0, maxWord) : tok);
    } else if (tok !== kind.literal) return null;
  }
  return out;
}

/** A caption fragment that reports what the parser dropped (empty when nothing was). */
export function parseReport(p: ParsedOps, max: number, noun = "operations"): string {
  const parts: string[] = [];
  if (p.skipped.length) {
    const shown = p.skipped
      .slice(0, 3)
      .map((s) => `"${s}"`)
      .join(", ");
    parts.push(
      `Skipped ${p.skipped.length} unreadable entr${p.skipped.length > 1 ? "ies" : "y"}: ${shown}${p.skipped.length > 3 ? "…" : ""}.`,
    );
  }
  if (p.truncated) parts.push(`Only the first ${max} ${noun} are used.`);
  return parts.join(" ");
}
