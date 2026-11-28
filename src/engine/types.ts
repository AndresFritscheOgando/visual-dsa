/**
 * Core trace model. A trace generator runs an algorithm once and records a
 * step tree: micro-steps with full snapshots, grouped into phases.
 * Every visual is a pure function of a fractional step index `t`.
 */

export type VisualState =
  | "idle"
  | "active"
  | "moving"
  | "special"
  | "visited"
  | "frontier"
  | "done"
  | "rejected";

export interface OpCounts {
  compares: number;
  swaps: number;
  writes: number;
  visits: number;
}

export type StageKind =
  | "array"
  | "grid"
  | "graph"
  | "tree"
  | "table"
  | "linked"
  | "bucket"
  | "string";

export interface Step<S = unknown> {
  /** Semantic kind of the step, e.g. "compare", "swap". */
  kind: string;
  /** Code-sync key; code files tag lines with `@a:<anchor>`. */
  anchor: string;
  caption: string;
  state: S;
  /** Cumulative operation counts after this step. */
  ops: OpCounts;
  /** Cumulative ticks on the shared operation clock (sum of ops). */
  tick: number;
  /** Call stack frames, outermost first. */
  stack: string[];
  /** Element ids the cinematic camera should frame. Empty = whole scene. */
  focus: number[];
}

export interface Phase {
  label: string;
  /** First step index (inclusive). */
  start: number;
  /** Last step index (inclusive). */
  end: number;
  depth: number;
}

export interface Trace<S = unknown, Static = unknown> {
  stage: StageKind;
  /** Data that does not change between steps (layouts, grid size...). */
  static: Static;
  steps: Step<S>[];
  phases: Phase[];
  /** One-line human result, e.g. "Sorted 32 elements". */
  result: string;
}

/* ---------- Stage snapshots ---------- */

export interface ArrayItem {
  id: number;
  value: number;
  state: VisualState;
  /** Horizontal slot (0..n-1). */
  slot: number;
  /** Recursion layer (0 = main row). */
  level: number;
}

export interface ArrayMarker {
  label: string;
  /** Slot the marker points at. */
  slot: number;
  state: VisualState;
  /** Layer the marker sits under (defaults to the deepest item at that slot). */
  level?: number;
}

export interface ArraySnapshot {
  items: ArrayItem[];
  markers: ArrayMarker[];
  /** For heap sort: size of the heap prefix shown as a tree. */
  heapSize?: number;
}

export interface ArrayStatic {
  n: number;
  maxValue: number;
  /** Show a heap-tree view above the array. */
  heapView?: boolean;
}

export const CELL = {
  empty: 0,
  wall: 1,
  frontier: 2,
  visited: 3,
  current: 4,
  path: 5,
  start: 6,
  goal: 7,
} as const;
export type CellCode = (typeof CELL)[keyof typeof CELL];

export interface GridSnapshot {
  /** One code per cell, row-major. */
  cells: Uint8Array;
}

export interface GridStatic {
  rows: number;
  cols: number;
  start: number;
  goal: number;
}

export interface GraphNodeState {
  state: VisualState;
  /** Label under the node (distance, order...). */
  note: string;
}

export interface GraphSnapshot {
  nodes: GraphNodeState[];
  edges: VisualState[];
  /** Per-node badge (e.g. in-degree); empty string = no badge. Directed graphs only. */
  badges?: string[];
  /** Node ids in a resulting order, drawn as an output strip under the graph. */
  output?: number[];
  /** Node ids waiting in a queue, drawn as a strip above the output. */
  queue?: number[];
}

export interface GraphStatic {
  nodes: { id: number; label: string; x: number; y: number }[];
  edges: { u: number; v: number; w: number }[];
  weighted: boolean;
  /** Edges point u → v (arrowheads). Undirected when absent. */
  directed?: boolean;
  /** Caption for the output strip (e.g. "Order"). */
  outputLabel?: string;
}

export interface TreeNodeSnap {
  id: number;
  value: number;
  state: VisualState;
  left: number | null;
  right: number | null;
  /** Small annotation (height / balance factor, a trie prefix). */
  note: string;
  /** n-ary trees: ordered child ids (used instead of left/right). */
  children?: number[];
  /** n-ary trees: label on the edge from the parent (a trie letter). */
  edge?: string;
  /** End-of-word marker (trie). */
  end?: boolean;
  /** Text shown on the node instead of `value` ("" shows nothing). */
  label?: string;
}

export interface TreeSnapshot {
  root: number | null;
  nodes: TreeNodeSnap[];
  /** A value being carried around (e.g. the value being inserted). */
  probe?: { value: number; at: number | null; state: VisualState; label?: string };
}

export interface TreeStatic {
  /** Lay out `children` (any number per node) instead of left/right. */
  nary?: boolean;
}

/* ---------- Table stage (dynamic programming) ---------- */

export interface TableStatic {
  rows: number;
  cols: number;
  rowHeaders: string[];
  colHeaders: string[];
  /** Axis titles, e.g. "A" / "B" or "item" / "capacity". */
  rowTitle: string;
  colTitle: string;
  /** Title of the result strip under the table. */
  resultLabel: string;
}

export interface TableSnapshot {
  /** Row-major cell values; null = not filled yet. */
  values: (number | null)[];
  states: VisualState[];
  rowStates: VisualState[];
  colStates: VisualState[];
  /** Dependency arrows for the current step only (cell indices). */
  arrows: { from: number; to: number }[];
  /** Tokens of the answer built during traceback. */
  result: string[];
}

/* ---------- String stage ---------- */

export interface StringStatic {
  text: string[];
  pattern?: string[];
  /** Auxiliary rows under the text (failure table, seen characters). */
  aux: { label: string; cols: string[] }[];
}

export interface StringSnapshot {
  text: VisualState[];
  pattern?: { offset: number; states: VisualState[] };
  /** Brackets over text ranges [left, right] (inclusive); right < left = empty. */
  windows: { label: string; left: number; right: number; state: VisualState }[];
  markers: { label: string; index: number; row: "text" | "pattern"; state: VisualState }[];
  aux: { values: string[]; states: VisualState[] }[];
}

/* ---------- Linked stage ---------- */

export interface LinkedNodeSnap {
  id: number;
  label: string;
  /** Small text under the node (a value next to an LRU key). */
  note?: string;
  state: VisualState;
  next: number | null;
  /** Doubly linked lists only. */
  prev?: number | null;
  /** Layout position in node slots: x along the list, y below it. */
  x: number;
  y: number;
}

export interface LinkedSnapshot {
  nodes: LinkedNodeSnap[];
  /** Named pointers floating above nodes; `at: null` points at the null marker. */
  pointers: {
    label: string;
    at: number | null;
    state: VisualState;
    /** Where a null pointer floats, in node slots (default: right of the list). */
    nullAt?: number;
  }[];
  /** Bucket view (LRU cache): map entries pointing at list nodes. */
  buckets?: { key: string | null; target: number | null; state: VisualState }[];
}

export interface LinkedStatic {
  doubly: boolean;
  /** Show the map column beside the list (the trace's bucket view). */
  bucketView: boolean;
  /** Slots in the bucket column. */
  bucketSlots?: number;
}

/* ---------- Bucket stage (hash table) ---------- */

export interface BucketEntrySnap {
  id: number;
  key: string;
  value: string;
  state: VisualState;
  /** Id of the table the entry lives in. */
  table: number;
  bucket: number;
  /** Position in the bucket's chain. */
  slot: number;
}

export interface BucketTableSnap {
  id: number;
  capacity: number;
  /** Depth layer: 0 = front (current table), 1 = behind (the old table while resizing). */
  depth: number;
  states: VisualState[];
}

export interface BucketSnapshot {
  tables: BucketTableSnap[];
  entries: BucketEntrySnap[];
  /**
   * The key travelling to its bucket and along the chain: bucket null = at the hash station,
   * slot -1 = on the bucket itself, slot k = beside chain entry k.
   */
  probe?: {
    key: string;
    table: number;
    bucket: number | null;
    slot: number;
    state: VisualState;
  };
  /** The visible hash computation for the current key. */
  hash?: string;
}

export interface BucketStatic {
  /** Every table that appears in the run (sizes the instanced meshes). */
  tables: { id: number; capacity: number }[];
  maxEntries: number;
  /** Longest chain in the run (sets the column pitch). */
  maxChain: number;
}

export type AnyTrace = Trace<unknown, unknown>;
