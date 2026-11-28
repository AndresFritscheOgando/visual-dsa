import type { LinkedNodeSnap, LinkedSnapshot, VisualState } from "./types";

export interface LNode {
  id: number;
  label: string;
  note?: string;
  state: VisualState;
  next: number | null;
  prev: number | null;
  x: number;
  y: number;
}

export interface Pointer {
  label: string;
  at: number | null;
  state: VisualState;
  /** Where a null pointer floats, in node slots (default: right of the list). */
  nullAt?: number;
}

/**
 * Working model for linked structures. Node ids are stable, so re-pointing a link
 * animates its arrow head from the old target to the new one. Positions are in
 * node slots; `layoutRow` lines up everything reachable from `head`.
 */
export class LinkedModel {
  nodes = new Map<number, LNode>();
  head: number | null = null;
  pointers: Pointer[] = [];
  buckets?: { key: string | null; target: number | null; state: VisualState }[];
  private nextId = 0;

  constructor(readonly doubly = false) {}

  create(label: string, x: number, y: number, note?: string): number {
    const id = this.nextId++;
    this.nodes.set(id, { id, label, note, state: "idle", next: null, prev: null, x, y });
    return id;
  }

  get(id: number): LNode {
    const n = this.nodes.get(id);
    if (!n) throw new Error(`missing list node ${id}`);
    return n;
  }

  remove(id: number): void {
    this.nodes.delete(id);
  }

  /** Ids from head along `next` (stops at a repeat, so cycles are safe). */
  order(): number[] {
    const out: number[] = [];
    const seen = new Set<number>();
    for (let id = this.head; id !== null && !seen.has(id); id = this.get(id).next) {
      seen.add(id);
      out.push(id);
    }
    return out;
  }

  get size(): number {
    return this.order().length;
  }

  /** Line up the reachable nodes: head at slot 0. */
  layoutRow(): void {
    this.order().forEach((id, i) => {
      const n = this.get(id);
      n.x = i;
      n.y = 0;
    });
  }

  /** Rightmost slot in use (for placing null and new nodes). */
  maxX(): number {
    let m = -1;
    for (const n of this.nodes.values()) m = Math.max(m, n.x);
    return m;
  }

  point(label: string, at: number | null, state: VisualState, nullAt?: number): void {
    const p = this.pointers.find((x) => x.label === label);
    if (p) {
      p.at = at;
      p.state = state;
      p.nullAt = nullAt;
    } else this.pointers.push({ label, at, state, nullAt });
  }

  drop(...labels: string[]): void {
    this.pointers = this.pointers.filter((p) => !labels.includes(p.label));
  }

  clear(except: VisualState[] = []): void {
    for (const n of this.nodes.values()) if (!except.includes(n.state)) n.state = "idle";
    if (this.buckets) for (const b of this.buckets) if (!except.includes(b.state)) b.state = "idle";
  }

  values(): string[] {
    return this.order().map((id) => this.get(id).label);
  }

  snapshot(): LinkedSnapshot {
    const nodes: LinkedNodeSnap[] = [...this.nodes.values()].map((n) => ({
      id: n.id,
      label: n.label,
      note: n.note,
      state: n.state,
      next: n.next,
      prev: this.doubly ? n.prev : undefined,
      x: n.x,
      y: n.y,
    }));
    return {
      nodes,
      pointers: this.pointers.map((p) => ({
        label: p.label,
        at: p.at,
        state: p.state,
        ...(p.nullAt !== undefined ? { nullAt: p.nullAt } : {}),
      })),
      buckets: this.buckets?.map((b) => ({ ...b })),
    };
  }
}
