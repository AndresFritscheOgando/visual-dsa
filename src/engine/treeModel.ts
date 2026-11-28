import type { TreeNodeSnap, TreeSnapshot, VisualState } from "./types";

export interface TNode {
  id: number;
  value: number;
  left: number | null;
  right: number | null;
  state: VisualState;
  note: string;
  height: number;
}

/** Pointer-based binary tree with stable node ids (so rotations animate). */
export class TreeModel {
  nodes = new Map<number, TNode>();
  root: number | null = null;
  private nextId = 0;
  probe: TreeSnapshot["probe"] = undefined;

  create(value: number): number {
    const id = this.nextId++;
    this.nodes.set(id, { id, value, left: null, right: null, state: "idle", note: "", height: 1 });
    return id;
  }

  get(id: number): TNode {
    const n = this.nodes.get(id);
    if (!n) throw new Error(`missing node ${id}`);
    return n;
  }

  remove(id: number): void {
    this.nodes.delete(id);
  }

  h(id: number | null): number {
    return id === null ? 0 : this.get(id).height;
  }

  update(id: number): void {
    const n = this.get(id);
    n.height = 1 + Math.max(this.h(n.left), this.h(n.right));
  }

  balance(id: number): number {
    const n = this.get(id);
    return this.h(n.left) - this.h(n.right);
  }

  clear(except: VisualState[] = []): void {
    for (const n of this.nodes.values()) if (!except.includes(n.state)) n.state = "idle";
  }

  /** Ids on the path root → … (for focus). */
  subtree(id: number | null, out: number[] = []): number[] {
    if (id === null) return out;
    out.push(id);
    const n = this.get(id);
    this.subtree(n.left, out);
    this.subtree(n.right, out);
    return out;
  }

  inorder(id: number | null = this.root, out: number[] = []): number[] {
    if (id === null) return out;
    const n = this.get(id);
    this.inorder(n.left, out);
    out.push(n.value);
    this.inorder(n.right, out);
    return out;
  }

  preorder(id: number | null = this.root, out: number[] = []): number[] {
    if (id === null) return out;
    const n = this.get(id);
    out.push(n.value);
    this.preorder(n.left, out);
    this.preorder(n.right, out);
    return out;
  }

  snapshot(): TreeSnapshot {
    const nodes: TreeNodeSnap[] = [...this.nodes.values()].map((n) => ({
      id: n.id,
      value: n.value,
      state: n.state,
      left: n.left,
      right: n.right,
      note: n.note,
    }));
    return { root: this.root, nodes, probe: this.probe ? { ...this.probe } : undefined };
  }
}

/** Parse "i 50, i 30, s 60, d 30" (also accepts insert/search/delete words). */
export function parseOps(text: string): { op: "i" | "s" | "d"; v: number }[] {
  const out: { op: "i" | "s" | "d"; v: number }[] = [];
  for (const m of text.matchAll(
    /\b(i|s|d|insert|search|find|delete|del|remove)\s*:?\s*(-?\d+)/gi,
  )) {
    const w = m[1].toLowerCase();
    const op = w.startsWith("i") ? "i" : w.startsWith("s") || w.startsWith("f") ? "s" : "d";
    out.push({ op, v: Math.min(999, Math.max(0, Number(m[2]))) });
  }
  return out.slice(0, 60);
}
