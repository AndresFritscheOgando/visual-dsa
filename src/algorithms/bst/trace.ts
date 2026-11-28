import { TraceBuilder } from "../../engine/builder";
import type { SettingValues } from "../../engine/module";
import { createRng, randInt } from "../../engine/rng";
import { parseOps, TreeModel } from "../../engine/treeModel";
import type { TreeSnapshot, TreeStatic } from "../../engine/types";

export const PRESETS: Record<string, string> = {
  classic: "i 50, i 30, i 70, i 20, i 40, i 60, i 80, i 40, s 60, s 35, d 20, d 30, d 50",
  degenerate: "i 10, i 20, i 30, i 40, i 50, i 60, i 70, s 70",
};

export function opsFor(values: SettingValues) {
  const preset = String(values.preset ?? "classic");
  if (preset === "custom") {
    const parsed = parseOps(String(values.ops ?? ""));
    if (parsed.length) return parsed;
  }
  if (preset === "random") {
    const rng = createRng(Number(values.seed ?? 1));
    const ops: { op: "i" | "s" | "d"; v: number }[] = [];
    const inserted: number[] = [];
    for (let k = 0; k < 11; k++) {
      const v = randInt(rng, 1, 99);
      ops.push({ op: "i", v });
      inserted.push(v);
    }
    ops.push({ op: "s", v: inserted[randInt(rng, 0, inserted.length - 1)] });
    ops.push({ op: "s", v: randInt(rng, 1, 99) });
    ops.push({ op: "d", v: inserted[randInt(rng, 0, inserted.length - 1)] });
    ops.push({ op: "d", v: inserted[0] });
    return ops;
  }
  return parseOps(PRESETS[preset] ?? PRESETS.classic);
}

export function trace(values: SettingValues) {
  const ops = opsFor(values);
  const t = new TreeModel();
  const b = new TraceBuilder<TreeSnapshot, TreeStatic>("tree", {});
  const emit = (
    kind: string,
    anchor: string,
    caption: string,
    focus: number[] = [],
    o: { compares?: number; writes?: number; visits?: number } = {},
  ) => b.emit(t.snapshot(), { kind, anchor, caption, focus, ops: o });

  emit(
    "start",
    "attach",
    `A binary search tree keeps every left subtree smaller and every right subtree larger than its node. ${ops.length} operations queued.`,
  );

  const insert = (id: number | null, v: number, parentFocus: number[]): number => {
    if (id === null) {
      const nid = t.create(v);
      t.get(nid).state = "done";
      t.probe = undefined;
      return nid;
    }
    const n = t.get(id);
    b.push(`insert(${n.value}, ${v})`);
    n.state = "active";
    t.probe = { value: v, at: id, state: "moving" };
    if (v === n.value) {
      emit("dup", "dup", `${v} is already in the tree — duplicates are ignored.`, [id], {
        compares: 1,
      });
      n.state = "idle";
      t.probe = undefined;
      b.pop();
      return id;
    }
    const left = v < n.value;
    emit(
      "insert-go",
      "insert-go",
      `${v} ${left ? "<" : ">"} ${n.value} → go ${left ? "left" : "right"}${(left ? n.left : n.right) === null ? " (empty spot)" : ""}.`,
      [id, ...parentFocus],
      { compares: 1 },
    );
    n.state = "visited";
    if (left) {
      const child = insert(n.left, v, [id]);
      const attached = n.left === null;
      n.left = child;
      if (attached)
        emit("attach", "attach", `Attach ${v} as the left child of ${n.value}.`, [child, id], {
          writes: 1,
        });
    } else {
      const child = insert(n.right, v, [id]);
      const attached = n.right === null;
      n.right = child;
      if (attached)
        emit("attach", "attach", `Attach ${v} as the right child of ${n.value}.`, [child, id], {
          writes: 1,
        });
    }
    b.pop();
    return id;
  };

  const search = (v: number): void => {
    let id = t.root;
    while (id !== null) {
      const n = t.get(id);
      n.state = "active";
      t.probe = { value: v, at: id, state: "active" };
      if (v === n.value) {
        n.state = "done";
        t.probe = undefined;
        emit("found", "found", `${v} = ${n.value} → found!`, [id], { compares: 1, visits: 1 });
        return;
      }
      const left = v < n.value;
      emit(
        "search-go",
        "search-go",
        `${v} ${left ? "<" : ">"} ${n.value} → search the ${left ? "left" : "right"} subtree.`,
        [id],
        {
          compares: 1,
          visits: 1,
        },
      );
      n.state = "visited";
      id = left ? n.left : n.right;
    }
    t.probe = { value: v, at: null, state: "rejected" };
    emit("missing", "missing", `Fell off the tree: ${v} is not present.`, []);
    t.probe = undefined;
  };

  const minId = (id: number): number => {
    let cur = id;
    for (;;) {
      const n = t.get(cur);
      n.state = "frontier";
      emit(
        "successor",
        "successor",
        n.left === null
          ? `${n.value} has no left child: it's the in-order successor.`
          : `Successor search: go left from ${n.value}.`,
        [cur],
        {
          compares: 1,
        },
      );
      if (n.left === null) return cur;
      n.state = "visited";
      cur = n.left;
    }
  };

  const del = (id: number | null, v: number): number | null => {
    if (id === null) {
      t.probe = { value: v, at: null, state: "rejected" };
      emit(
        "missing",
        "missing",
        `Reached an empty spot: ${v} isn't in the tree, nothing to delete.`,
        [],
      );
      t.probe = undefined;
      return null;
    }
    const n = t.get(id);
    b.push(`delete(${n.value}, ${v})`);
    n.state = "active";
    t.probe = { value: v, at: id, state: "rejected" };
    if (v !== n.value) {
      const left = v < n.value;
      emit(
        "delete-go",
        "delete-go",
        `${v} ${left ? "<" : ">"} ${n.value} → look ${left ? "left" : "right"}.`,
        [id],
        { compares: 1 },
      );
      n.state = "visited";
      if (left) n.left = del(n.left, v);
      else n.right = del(n.right, v);
      b.pop();
      return id;
    }
    t.probe = undefined;
    n.state = "rejected";
    if (n.left === null || n.right === null) {
      const child = n.left ?? n.right;
      const what =
        child === null
          ? `${n.value} is a leaf — just remove it.`
          : `${n.value} has one child — splice it out and let ${t.get(child).value} take its place.`;
      emit("unlink", "unlink", what, [id, ...(child !== null ? [child] : [])], { compares: 1 });
      t.remove(id);
      b.pop();
      return child;
    }
    emit(
      "successor",
      "successor",
      `${n.value} has two children: replace it with its in-order successor (smallest value in the right subtree).`,
      [id],
      { compares: 1 },
    );
    const s = minId(n.right);
    const sv = t.get(s).value;
    n.value = sv;
    n.state = "moving";
    emit(
      "successor",
      "successor",
      `Copy ${sv} up into the node, then delete the old ${sv} from the right subtree.`,
      [id, s],
      {
        writes: 1,
      },
    );
    t.clear();
    n.right = del(n.right, sv);
    b.pop();
    return id;
  };

  ops.forEach(({ op, v }, i) => {
    t.clear();
    const label = op === "i" ? `Insert ${v}` : op === "s" ? `Search ${v}` : `Delete ${v}`;
    b.beginPhase(`${i + 1}. ${label}`);
    if (op === "i") {
      if (t.root === null) {
        t.root = t.create(v);
        t.get(t.root).state = "done";
        emit("attach", "attach", `The tree is empty: ${v} becomes the root.`, [t.root], {
          writes: 1,
        });
      } else insert(t.root, v, []);
    } else if (op === "s") search(v);
    else t.root = del(t.root, v);
    b.endPhase();
  });
  t.clear();
  t.probe = undefined;
  emit(
    "end",
    "attach",
    `Done. In-order traversal gives the sorted values: ${t.inorder().join(", ") || "(empty)"}.`,
  );
  return b.build(`In-order: ${t.inorder().join(" ")}`);
}
