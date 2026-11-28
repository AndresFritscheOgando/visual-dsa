import type { AnyTrace, StageKind } from "./types";

export type Family =
  | "sorting"
  | "searching"
  | "pathfinding"
  | "trees"
  | "graphs"
  | "dp"
  | "lists"
  | "hashing"
  | "strings"
  | "patterns";

/** Every family, in catalog / home page order. */
export const FAMILIES: Family[] = [
  "sorting",
  "searching",
  "pathfinding",
  "trees",
  "graphs",
  "dp",
  "lists",
  "hashing",
  "strings",
  "patterns",
];

/** What an entry teaches: a plain algorithm, a data structure's operations, or a pattern. */
export type EntryKind = "algorithm" | "data structure" | "pattern";

export interface AlgorithmMeta {
  slug: string;
  title: string;
  family: Family;
  /** Defaults to "algorithm". */
  kind?: EntryKind;
  /** Patterns only: the one example problem the technique is run on. */
  example?: string;
  stage: StageKind;
  summary: string;
  complexity: { best: string; average: string; worst: string; space: string };
  properties: string[];
  prerequisites: string[];
  related: string[];
  order: number;
  /** Which comparison race the algorithm can join. */
  race?: "sorting" | "pathfinding";
}

export type SettingDef =
  | {
      key: string;
      label: string;
      kind: "int";
      min: number;
      max: number;
      default: number;
      /**
       * Named choices that depend on other settings (e.g. the nodes of the chosen graph).
       * When present the UI shows a picker and the value is clamped to the list.
       */
      choices?: (values: SettingValues) => string[];
      /** Another setting this one must differ from (its choice is disabled). */
      distinctFrom?: string;
      /** Only show when another setting has a given value. */
      when?: Record<string, string>;
    }
  | {
      key: string;
      label: string;
      kind: "select";
      options: { value: string; label: string }[];
      default: string;
      when?: Record<string, string>;
    }
  | {
      key: string;
      label: string;
      kind: "text";
      default: string;
      placeholder?: string;
      help?: string;
      when?: Record<string, string>;
    }
  | { key: string; label: string; kind: "seed"; default: number; when?: Record<string, string> };

export type SettingValues = Record<string, string | number>;

export interface GridInput {
  rows: number;
  cols: number;
  /** 1 = wall, row-major. */
  walls: Uint8Array;
  start: number;
  goal: number;
}

export interface BuildExtra {
  /** Custom grid painted by the user (overrides the maze preset). */
  grid?: GridInput;
}

export interface AlgorithmModule {
  meta: AlgorithmMeta;
  settings: SettingDef[];
  /** Every anchor the trace generator can emit (checked against code files). */
  anchors: readonly string[];
  build(values: SettingValues, extra?: BuildExtra): AnyTrace;
}

export function defaultValues(settings: SettingDef[]): SettingValues {
  const v: SettingValues = {};
  for (const s of settings) v[s.key] = s.default;
  return v;
}

/** Coerce raw values (e.g. from a URL) against the setting definitions. */
export function coerceValues(settings: SettingDef[], raw: Record<string, string>): SettingValues {
  const v = defaultValues(settings);
  for (const s of settings) {
    const r = raw[s.key];
    if (r === undefined) continue;
    if (s.kind === "int") {
      const n = Number.parseInt(r, 10);
      if (Number.isFinite(n)) v[s.key] = Math.min(s.max, Math.max(s.min, n));
    } else if (s.kind === "seed") {
      const n = Number.parseInt(r, 10);
      if (Number.isFinite(n)) v[s.key] = Math.abs(n) % 1_000_000;
    } else if (s.kind === "select") {
      if (s.options.some((o) => o.value === r)) v[s.key] = r;
    } else {
      v[s.key] = r.slice(0, 400);
    }
  }
  return clampChoices(settings, v);
}

/** Clamp every value that has dynamic choices into range for the current settings. */
export function clampChoices(settings: SettingDef[], values: SettingValues): SettingValues {
  let out = values;
  for (const s of settings) {
    if (s.kind !== "int" || !s.choices || !isVisible(s, values)) continue;
    const n = s.choices(out).length;
    let v = Math.min(n - 1, Math.max(0, Number(out[s.key])));
    // Keep the two picks distinct (e.g. start ≠ goal) by moving this one, visibly.
    if (s.distinctFrom && Number(out[s.distinctFrom]) === v) v = v === n - 1 ? 0 : n - 1;
    if (v !== out[s.key]) out = { ...out, [s.key]: v };
  }
  return out;
}

export function isVisible(def: SettingDef, values: SettingValues): boolean {
  if (!def.when) return true;
  return Object.entries(def.when).every(([k, val]) => String(values[k]) === val);
}
