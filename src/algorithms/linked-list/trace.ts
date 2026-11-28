import { TraceBuilder } from "../../engine/builder";
import { type OpGrammar, parseOpSequence, parseReport } from "../../engine/inputs";
import { LinkedModel } from "../../engine/linkedModel";
import type { SettingValues } from "../../engine/module";
import type { LinkedSnapshot, LinkedStatic } from "../../engine/types";

export const DEFAULT_OPS =
  "append 4, append 8, append 15, prepend 2, insert 6 at 2, delete 8, find 15, reverse";
export const MAX_NODES = 12;
export const MAX_OPS = 24;

const GRAMMAR: OpGrammar = {
  append: { shapes: [["int"]], aliases: ["push", "add", "a"] },
  prepend: { shapes: [["int"]], aliases: ["unshift", "pushfront", "p"] },
  insert: { shapes: [["int", { literal: "at" }, "int"]], aliases: ["i"] },
  delete: { shapes: [["int"]], aliases: ["remove", "del", "d"] },
  find: { shapes: [["int"]], aliases: ["search", "contains", "f", "s"] },
  reverse: { shapes: [[]], aliases: ["rev", "r"] },
};

export function parseListOps(text: string) {
  return parseOpSequence(text, GRAMMAR, { maxOps: MAX_OPS, min: 0, max: 999 });
}

type Ops = { compares?: number; writes?: number; visits?: number };

export function trace(values: SettingValues) {
  let parsed = parseListOps(String(values.ops ?? DEFAULT_OPS));
  if (parsed.ops.length === 0) parsed = parseListOps(DEFAULT_OPS);
  const L = new LinkedModel(false);
  const b = new TraceBuilder<LinkedSnapshot, LinkedStatic>("linked", {
    doubly: false,
    bucketView: false,
  });
  const emit = (anchor: string, caption: string, focus: number[], ops: Ops = {}) =>
    b.emit(L.snapshot(), { kind: anchor, anchor, caption, focus, ops });
  const val = (id: number) => L.get(id).label;
  const headPtr = () => L.point("head", L.head, "special", 0);
  const settle = () => {
    L.clear();
    L.drop("curr", "prev", "next", "new");
    L.layoutRow();
    headPtr();
  };

  headPtr();
  const report = parseReport(parsed, MAX_OPS);
  emit(
    "start",
    `A singly linked list: every node holds a value and a pointer to the next node; the last one points to null. Only head is stored, so reaching position i means walking i links.${report ? ` ${report}` : ""}`,
    [],
  );

  /** Walk curr from head to position `pos` (or to the last node with pos = -1). Returns its id. */
  const walkTo = (pos: number, why: string): number => {
    let id = L.head!;
    let i = 0;
    L.get(id).state = "active";
    L.point("curr", id, "active");
    emit("walk", `Start at head (${val(id)}) to ${why}.`, [id], { visits: 1 });
    for (;;) {
      const n = L.get(id);
      const stop = pos < 0 ? n.next === null : i === pos;
      if (stop) return id;
      n.state = "visited";
      id = n.next!;
      i++;
      L.get(id).state = "active";
      L.point("curr", id, "active");
      emit(
        "walk",
        `Follow next to ${val(id)}${pos >= 0 ? ` (position ${i})` : ""}: a list can't jump, only walk.`,
        [id],
        { visits: 1 },
      );
    }
  };

  const append = (v: number, why = "") => {
    if (L.head === null) {
      const id = L.create(String(v), 0, 0);
      L.get(id).state = "moving";
      L.head = id;
      headPtr();
      emit(
        "link-head",
        `${why}The list is empty: the new node ${v} becomes head (its next is null).`,
        [id],
        {
          writes: 2,
        },
      );
      return;
    }
    const lastId = walkTo(-1, `find the last node`);
    const last = L.get(lastId);
    const id = L.create(String(v), last.x + 1, -1.3);
    L.get(id).state = "moving";
    L.point("new", id, "moving");
    emit(
      "create",
      `${why}${val(lastId)}.next is null: it's the last node. Create node ${v}.`,
      [lastId, id],
      {
        writes: 1,
      },
    );
    last.next = id;
    L.get(id).y = 0;
    emit("link", `Re-point ${val(lastId)}.next from null to ${v}: appended.`, [lastId, id], {
      writes: 1,
    });
  };

  const prepend = (v: number, why = "") => {
    const oldHead = L.head;
    const id = L.create(String(v), -1, -1.3);
    L.get(id).state = "moving";
    L.point("new", id, "moving");
    emit("create", `${why}Create node ${v} in front of the list.`, [id], { writes: 1 });
    L.get(id).next = oldHead;
    emit(
      "link",
      oldHead === null
        ? `Its next stays null: the list was empty.`
        : `First point ${v}.next at the current head (${val(oldHead)}), so the rest of the list stays reachable.`,
      [id, ...(oldHead !== null ? [oldHead] : [])],
      { writes: 1 },
    );
    L.head = id;
    L.get(id).y = 0;
    headPtr();
    L.layoutRow();
    emit("link-head", `Then move head to ${v}. Two pointer writes, no walking: O(1).`, [id], {
      writes: 1,
    });
  };

  const insertAt = (v: number, pos: number) => {
    const size = L.size;
    if (pos <= 0) return prepend(v, `Position ${pos} is the front: `);
    if (pos >= size) return append(v, `Position ${pos} is past the end (size ${size}): append. `);
    const prevId = walkTo(pos - 1, `reach position ${pos - 1}, the node before the gap`);
    const prev = L.get(prevId);
    const afterId = prev.next!;
    const id = L.create(String(v), prev.x + 0.5, -1.3);
    L.get(id).state = "moving";
    L.point("new", id, "moving");
    emit("create", `Create node ${v}.`, [prevId, id], { writes: 1 });
    L.get(id).next = afterId;
    L.get(afterId).state = "frontier";
    emit(
      "link",
      `Order matters. First: ${v}.next = ${val(prevId)}.next (${val(afterId)}). Nothing is lost yet.`,
      [id, afterId],
      { writes: 1 },
    );
    prev.next = id;
    L.get(id).y = 0;
    L.layoutRow();
    emit(
      "link",
      `Then re-point ${val(prevId)}.next to ${v}. Doing this first would have dropped ${val(afterId)} and everything after it.`,
      [prevId, id],
      { writes: 1 },
    );
  };

  const del = (v: number) => {
    if (L.head === null) {
      emit("missing", `The list is empty: nothing to delete.`, []);
      return;
    }
    let prevId: number | null = null;
    let id: number | null = L.head;
    while (id !== null) {
      const n = L.get(id);
      n.state = "active";
      L.point("curr", id, "active");
      if (prevId !== null) L.point("prev", prevId, "frontier");
      if (n.label === String(v)) {
        emit("found", `${n.label} = ${v}: this is the node to delete.`, [id], {
          compares: 1,
          visits: 1,
        });
        n.state = "rejected";
        if (prevId === null) {
          L.head = n.next;
          headPtr();
          emit(
            "unlink",
            `It's the head: move head to ${n.next === null ? "null" : val(n.next)}. Nothing else points at ${v} now.`,
            [id],
            { writes: 1 },
          );
        } else {
          const p = L.get(prevId);
          p.next = n.next;
          emit(
            "unlink",
            `Re-point ${p.label}.next past it, to ${n.next === null ? "null" : val(n.next)}. One write: O(1) once you're there; we keep prev for exactly this.`,
            [prevId, id],
            { writes: 1 },
          );
        }
        L.remove(id);
        settle();
        emit("unlink", `The unlinked node is gone; the list closes the gap.`, [], {});
        return;
      }
      emit("walk", `${n.label} ≠ ${v}: move prev and curr one node on.`, [id], {
        compares: 1,
        visits: 1,
      });
      n.state = "visited";
      prevId = id;
      id = n.next;
    }
    L.point("curr", null, "rejected");
    emit("missing", `curr reached null: ${v} isn't in the list, nothing to delete.`, [], {});
  };

  const find = (v: number) => {
    let id = L.head;
    let i = 0;
    while (id !== null) {
      const n = L.get(id);
      n.state = "active";
      L.point("curr", id, "active");
      if (n.label === String(v)) {
        n.state = "done";
        emit("found", `${n.label} = ${v}: found at position ${i}, after ${i + 1} visits.`, [id], {
          compares: 1,
          visits: 1,
        });
        return;
      }
      emit("walk", `${n.label} ≠ ${v}: follow next.`, [id], { compares: 1, visits: 1 });
      n.state = "visited";
      id = n.next;
      i++;
    }
    L.point("curr", null, "rejected");
    emit("missing", `Reached null after ${i} nodes: ${v} isn't in the list.`, []);
  };

  const reverse = () => {
    if (L.head === null) {
      emit("reverse-done", `The empty list is its own reverse.`, []);
      return;
    }
    let prev: number | null = null;
    let curr: number | null = L.head;
    L.point("prev", null, "frontier", -1);
    L.point("curr", curr, "active");
    L.get(curr).state = "active";
    emit(
      "reverse-start",
      `Reverse in place with three pointers: prev (starts at null), curr (starts at head) and next. Each round flips one link.`,
      [curr],
    );
    while (curr !== null) {
      const c = L.get(curr);
      const nxt: number | null = c.next;
      L.point("next", nxt, "moving", L.maxX() + 1);
      emit(
        "save-next",
        `Save next = ${c.label}.next (${nxt === null ? "null" : val(nxt)}) before breaking the link, or the rest of the list is lost.`,
        [curr, ...(nxt !== null ? [nxt] : [])],
        { visits: 1 },
      );
      c.next = prev;
      c.state = "moving";
      emit(
        "flip",
        `Flip: ${c.label}.next now points back to ${prev === null ? "null" : val(prev)}.`,
        [curr, ...(prev !== null ? [prev] : [])],
        { writes: 1 },
      );
      c.state = "done";
      prev = curr;
      curr = nxt;
      L.point("prev", prev, "frontier");
      L.point("curr", curr, "active", L.maxX() + 1);
      L.drop("next");
      if (curr !== null) L.get(curr).state = "active";
      emit(
        "advance",
        curr === null
          ? `prev = ${val(prev)}, curr = null: every link has been flipped.`
          : `Move prev to ${val(prev)} and curr to ${val(curr)}.`,
        [prev, ...(curr !== null ? [curr] : [])],
        { visits: 1 },
      );
    }
    L.head = prev;
    L.clear();
    L.drop("prev", "curr");
    headPtr();
    emit(
      "reverse-done",
      `head = prev (${val(prev!)}). The old tail is the new head; every node was visited once, O(n) time, O(1) extra space.`,
      [prev!],
      { writes: 1 },
    );
    settle();
    emit("reverse-done", `Laid out in the new order: ${L.values().join(" → ")} → null.`, []);
  };

  parsed.ops.forEach(({ op, args }, k) => {
    settle();
    const v = Number(args[0]);
    const title =
      op === "insert"
        ? `Insert ${v} at ${args[1]}`
        : op === "reverse"
          ? "Reverse"
          : `${op[0].toUpperCase()}${op.slice(1)} ${v}`;
    b.beginPhase(`${k + 1}. ${title}`);
    const full = (op === "append" || op === "prepend" || op === "insert") && L.size >= MAX_NODES;
    if (full) {
      emit(
        "start",
        `The list already holds ${MAX_NODES} nodes, the cap here: ${title} skipped.`,
        [],
      );
    } else if (op === "append") append(v);
    else if (op === "prepend") prepend(v);
    else if (op === "insert") insertAt(v, Number(args[1]));
    else if (op === "delete") del(v);
    else if (op === "find") find(v);
    else reverse();
    b.endPhase();
  });
  settle();
  emit("start", `Done: ${L.size ? `${L.values().join(" → ")} → null` : "the list is empty"}.`, []);
  return b.build(L.size ? L.values().join(" → ") : "empty");
}
