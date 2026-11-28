import { TraceBuilder } from "../../engine/builder";
import { parseArray } from "../../engine/inputs";
import type { SettingValues } from "../../engine/module";
import { createRng, randInt } from "../../engine/rng";
import { TreeModel } from "../../engine/treeModel";
import type { TreeSnapshot, TreeStatic } from "../../engine/types";

export const MIX = "30, 20, 10, 40, 50, 25, 5, 7";

export function valuesFor(values: SettingValues): number[] {
  const preset = String(values.preset ?? "mix");
  const n = Math.min(20, Math.max(3, Number(values.size ?? 10)));
  if (preset === "ascending") return Array.from({ length: n }, (_, i) => (i + 1) * 5);
  if (preset === "random") {
    const rng = createRng(Number(values.seed ?? 1));
    return Array.from({ length: n }, () => randInt(rng, 1, 99));
  }
  if (preset === "custom") {
    const v = parseArray(String(values.custom ?? ""), 24);
    if (v.length) return v;
  }
  return parseArray(MIX, 24);
}

const bf = (x: number) => (x > 0 ? `+${x}` : String(x));

export function trace(values: SettingValues) {
  const vals = valuesFor(values);
  const t = new TreeModel();
  const b = new TraceBuilder<TreeSnapshot, TreeStatic>("tree", {});
  const emit = (
    kind: string,
    anchor: string,
    caption: string,
    focus: number[] = [],
    o: { compares?: number; writes?: number; swaps?: number } = {},
  ) => b.emit(t.snapshot(), { kind, anchor, caption, focus, ops: o });

  const notes = () => {
    for (const n of t.nodes.values()) n.note = bf(t.balance(n.id));
  };

  const rotRight = (y: number): number => {
    const Y = t.get(y);
    const x = Y.left!;
    const X = t.get(x);
    Y.left = X.right;
    X.right = y;
    t.update(y);
    t.update(x);
    return x;
  };
  const rotLeft = (x: number): number => {
    const X = t.get(x);
    const y = X.right!;
    const Y = t.get(y);
    X.right = Y.left;
    Y.left = x;
    t.update(x);
    t.update(y);
    return y;
  };

  /** Replace child pointer `old` with `next` in the parent (or root). */
  let relink: (next: number) => void = () => {};

  emit(
    "start",
    "attach",
    `An AVL tree is a BST that keeps every node's balance factor (left height − right height) in {−1, 0, +1} using rotations. Inserting: ${vals.join(", ")}.`,
  );

  const insert = (id: number | null, v: number, setLink: (n: number) => void): number => {
    if (id === null) {
      const nid = t.create(v);
      t.get(nid).state = "done";
      t.probe = undefined;
      setLink(nid);
      notes();
      emit("attach", "attach", `Attach ${v} as a new leaf (height 1, balance 0).`, [nid], {
        writes: 1,
      });
      return nid;
    }
    const n = t.get(id);
    b.push(`insert(${n.value}, ${v})`);
    n.state = "active";
    t.probe = { value: v, at: id, state: "moving" };
    if (v === n.value) {
      emit("go", "go", `${v} is already present — ignore it.`, [id], { compares: 1 });
      n.state = "idle";
      t.probe = undefined;
      b.pop();
      return id;
    }
    const left = v < n.value;
    emit("go", "go", `${v} ${left ? "<" : ">"} ${n.value} → go ${left ? "left" : "right"}.`, [id], {
      compares: 1,
    });
    n.state = "visited";
    if (left) insert(n.left, v, (c) => (n.left = c));
    else insert(n.right, v, (c) => (n.right = c));

    // Unwind: update height, check balance.
    t.update(id);
    notes();
    const bal = t.balance(id);
    n.state = Math.abs(bal) > 1 ? "special" : "frontier";
    emit(
      "height",
      "height",
      Math.abs(bal) > 1
        ? `Back at ${n.value}: height ${n.height}, balance ${bf(bal)} → unbalanced!`
        : `Back at ${n.value}: height ${n.height}, balance ${bf(bal)} — fine.`,
      [id],
      { compares: 1 },
    );
    n.state = "visited";
    let result = id;
    if (bal > 1 && v < t.get(n.left!).value) {
      result = rotRight(id);
      setLink(result);
      notes();
      t.get(result).state = "moving";
      emit(
        "rotate-right",
        "rotate-right",
        `Left-Left case: rotate right at ${n.value}; ${t.get(result).value} moves up.`,
        t.subtree(result),
        { swaps: 1 },
      );
    } else if (bal < -1 && v > t.get(n.right!).value) {
      result = rotLeft(id);
      setLink(result);
      notes();
      t.get(result).state = "moving";
      emit(
        "rotate-left",
        "rotate-left",
        `Right-Right case: rotate left at ${n.value}; ${t.get(result).value} moves up.`,
        t.subtree(result),
        { swaps: 1 },
      );
    } else if (bal > 1) {
      const c = n.left!;
      n.left = rotLeft(c);
      notes();
      t.get(n.left).state = "moving";
      emit(
        "rotate-lr",
        "rotate-lr",
        `Left-Right case, step 1: rotate left at ${t.get(c).value} to turn it into Left-Left.`,
        t.subtree(id),
        { swaps: 1 },
      );
      result = rotRight(id);
      setLink(result);
      notes();
      t.get(result).state = "moving";
      emit(
        "rotate-lr",
        "rotate-lr",
        `Step 2: rotate right at ${n.value}; ${t.get(result).value} becomes the subtree root.`,
        t.subtree(result),
        { swaps: 1 },
      );
    } else if (bal < -1) {
      const c = n.right!;
      n.right = rotRight(c);
      notes();
      t.get(n.right).state = "moving";
      emit(
        "rotate-rl",
        "rotate-rl",
        `Right-Left case, step 1: rotate right at ${t.get(c).value} to turn it into Right-Right.`,
        t.subtree(id),
        { swaps: 1 },
      );
      result = rotLeft(id);
      setLink(result);
      notes();
      t.get(result).state = "moving";
      emit(
        "rotate-rl",
        "rotate-rl",
        `Step 2: rotate left at ${n.value}; ${t.get(result).value} becomes the subtree root.`,
        t.subtree(result),
        { swaps: 1 },
      );
    }
    t.clear(["done"]);
    b.pop();
    return result;
  };

  relink = (r) => {
    t.root = r;
  };
  vals.forEach((v, i) => {
    t.clear();
    b.beginPhase(`${i + 1}. Insert ${v}`);
    if (t.root === null) {
      t.root = t.create(v);
      t.get(t.root).state = "done";
      notes();
      emit("attach", "attach", `${v} becomes the root.`, [t.root], { writes: 1 });
    } else {
      insert(t.root, v, relink);
    }
    t.probe = undefined;
    b.endPhase();
  });
  t.clear();
  emit(
    "end",
    "attach",
    `Balanced! Height ${t.h(t.root)} for ${t.nodes.size} nodes. Pre-order: ${t.preorder().join(", ")}.`,
  );
  return b.build(`Pre-order: ${t.preorder().join(" ")}`);
}
