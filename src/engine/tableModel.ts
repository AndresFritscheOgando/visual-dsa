import type { TableSnapshot, TableStatic, VisualState } from "./types";

/**
 * Working model for dynamic-programming tables. Cells are addressed by (row, col);
 * a filled cell keeps its value, and states are reset between steps by `clear`.
 */
export class TableModel {
  readonly rows: number;
  readonly cols: number;
  values: (number | null)[];
  states: VisualState[];
  rowStates: VisualState[];
  colStates: VisualState[];
  arrows: { from: number; to: number }[] = [];
  result: string[] = [];

  constructor(st: TableStatic) {
    this.rows = st.rows;
    this.cols = st.cols;
    this.values = new Array(st.rows * st.cols).fill(null);
    this.states = new Array(st.rows * st.cols).fill("idle");
    this.rowStates = new Array(st.rows).fill("idle");
    this.colStates = new Array(st.cols).fill("idle");
  }

  id(r: number, c: number): number {
    return r * this.cols + c;
  }

  get(r: number, c: number): number {
    const v = this.values[this.id(r, c)];
    if (v === null) throw new Error(`cell (${r}, ${c}) read before it was filled`);
    return v;
  }

  set(r: number, c: number, v: number): void {
    this.values[this.id(r, c)] = v;
  }

  state(r: number, c: number, s: VisualState): void {
    this.states[this.id(r, c)] = s;
  }

  /** Reset transient highlights; `keep` states (e.g. a traceback path) survive. */
  clear(keep: VisualState[] = ["done"]): void {
    for (let i = 0; i < this.states.length; i++)
      if (!keep.includes(this.states[i])) this.states[i] = "idle";
    for (let i = 0; i < this.rows; i++)
      if (!keep.includes(this.rowStates[i])) this.rowStates[i] = "idle";
    for (let i = 0; i < this.cols; i++)
      if (!keep.includes(this.colStates[i])) this.colStates[i] = "idle";
    this.arrows = [];
  }

  /** Ids of every cell in row `r` (the cinematic camera follows the current row). */
  row(r: number): number[] {
    return Array.from({ length: this.cols }, (_, c) => this.id(r, c));
  }

  snapshot(): TableSnapshot {
    return {
      values: [...this.values],
      states: [...this.states],
      rowStates: [...this.rowStates],
      colStates: [...this.colStates],
      arrows: this.arrows.map((a) => ({ ...a })),
      result: [...this.result],
    };
  }
}
