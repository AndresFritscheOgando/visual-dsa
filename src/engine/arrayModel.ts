import type { ArrayItem, ArrayMarker, ArraySnapshot, VisualState } from "./types";

/**
 * Mutable working model for array algorithms. `order[slot]` is the id of the
 * item currently at that logical position. Items also carry a visual position
 * (slot, level) that algorithms like merge sort move independently.
 */
export class ArrayModel {
  items: ArrayItem[];
  order: number[];

  constructor(values: number[]) {
    this.items = values.map((value, i) => ({ id: i, value, state: "idle", slot: i, level: 0 }));
    this.order = values.map((_, i) => i);
  }

  get n(): number {
    return this.order.length;
  }

  item(slot: number): ArrayItem {
    return this.items[this.order[slot]];
  }

  value(slot: number): number {
    return this.item(slot).value;
  }

  values(): number[] {
    return this.order.map((id) => this.items[id].value);
  }

  set(slots: number[], state: VisualState): void {
    for (const s of slots) this.item(s).state = state;
  }

  /** Reset every non-done item to idle (or a given state). */
  clear(except: VisualState[] = ["done"]): void {
    for (const it of this.items) if (!except.includes(it.state)) it.state = "idle";
  }

  swap(i: number, j: number): void {
    const a = this.order[i];
    const b = this.order[j];
    this.order[i] = b;
    this.order[j] = a;
    this.items[a].slot = j;
    this.items[b].slot = i;
  }

  /** Move item `id` to logical position `slot` (used by write-based algorithms). */
  place(id: number, slot: number, level?: number): void {
    this.order[slot] = id;
    const it = this.items[id];
    it.slot = slot;
    if (level !== undefined) it.level = level;
  }

  setLevel(slots: number[], level: number): void {
    for (const s of slots) this.item(s).level = level;
  }

  ids(slots: number[]): number[] {
    return slots.map((s) => this.order[s]);
  }

  snapshot(markers: ArrayMarker[] = [], heapSize?: number): ArraySnapshot {
    return {
      items: this.items.map((it) => ({ ...it })),
      markers,
      heapSize,
    };
  }
}

export function range(lo: number, hi: number): number[] {
  const r: number[] = [];
  for (let i = lo; i <= hi; i++) r.push(i);
  return r;
}
