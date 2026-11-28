import { TraceBuilder } from "../../engine/builder";
import { type OpGrammar, parseOpSequence, parseReport } from "../../engine/inputs";
import { LinkedModel } from "../../engine/linkedModel";
import type { SettingValues } from "../../engine/module";
import type { LinkedSnapshot, LinkedStatic } from "../../engine/types";

export const DEFAULT_OPS = "put 1, put 2, get 1, put 3, get 2, put 4, get 1, get 3, get 4";
export const MAX_OPS = 30;

const GRAMMAR: OpGrammar = {
  put: { shapes: [["int", "int"], ["int"]], aliases: ["set", "p"] },
  get: { shapes: [["int"]], aliases: ["g"] },
};

export function parseLruOps(text: string) {
  return parseOpSequence(text, GRAMMAR, { maxOps: MAX_OPS, min: 0, max: 99 });
}

type Ops = { compares?: number; writes?: number; visits?: number };

export function trace(values: SettingValues) {
  const capacity = Math.min(6, Math.max(2, Number(values.capacity ?? 3)));
  let parsed = parseLruOps(String(values.ops ?? DEFAULT_OPS));
  if (parsed.ops.length === 0) parsed = parseLruOps(DEFAULT_OPS);
  const L = new LinkedModel(true);
  L.buckets = Array.from({ length: capacity }, () => ({ key: null, target: null, state: "idle" }));
  const map = new Map<number, number>(); // key → node id
  const slotOf = new Map<number, number>(); // key → bucket slot
  let tail: number | null = null;
  const b = new TraceBuilder<LinkedSnapshot, LinkedStatic>("linked", {
    doubly: true,
    bucketView: true,
    bucketSlots: capacity,
  });
  const emit = (anchor: string, caption: string, focus: number[], ops: Ops = {}) =>
    b.emit(L.snapshot(), { kind: anchor, anchor, caption, focus, ops });
  const keyOf = (id: number) => L.get(id).label;
  const ptrs = () => {
    L.point("head", L.head, "special", 0);
    L.point("tail", tail, "frontier", 0);
  };
  const order = () => L.order().map(keyOf);
  const settle = () => {
    L.clear();
    L.layoutRow();
    ptrs();
  };
  const bucket = (key: number) => L.buckets![slotOf.get(key)!];

  /** Detach node `id` from the list (2 writes), keeping head/tail right. */
  const unlink = (id: number) => {
    const n = L.get(id);
    if (n.prev !== null) L.get(n.prev).next = n.next;
    else L.head = n.next;
    if (n.next !== null) L.get(n.next).prev = n.prev;
    else tail = n.prev;
    n.next = null;
    n.prev = null;
  };
  /** Insert node `id` at the head (most recently used). */
  const pushFront = (id: number) => {
    const n = L.get(id);
    n.prev = null;
    n.next = L.head;
    if (L.head !== null) L.get(L.head).prev = id;
    L.head = id;
    if (tail === null) tail = id;
  };

  ptrs();
  const report = parseReport(parsed, MAX_OPS);
  emit(
    "init",
    `An LRU cache of capacity ${capacity}: a hash map finds any key's node in O(1), and a doubly linked list keeps nodes in recency order, most recent at the head. Evict from the tail.${report ? ` ${report}` : ""}`,
    [],
  );

  const moveToFront = (id: number, why: string) => {
    if (L.head === id) {
      emit("hit", `${why} It is already at the head (most recent): nothing moves.`, [id]);
      return;
    }
    const n = L.get(id);
    const before = n.prev;
    const after = n.next;
    unlink(id);
    n.y = -1.2;
    n.state = "moving";
    ptrs();
    emit(
      "unlink",
      `${why} Unlink it: ${keyOf(before!)}.next skips to ${after === null ? `null and tail moves back to ${keyOf(before!)}` : `${keyOf(after)}, and ${keyOf(after)}.prev back to ${keyOf(before!)}`}. O(1) only because the node knows its prev: that's why the list is doubly linked.`,
      [id, before!, ...(after !== null ? [after] : [])],
      { writes: 2 },
    );
    pushFront(id);
    n.y = 0;
    L.layoutRow();
    ptrs();
    emit(
      "to-head",
      `Relink it at the head: four pointer writes, no walking. Key ${keyOf(id)} is now the most recently used.`,
      [id],
      { writes: 4 },
    );
  };

  parsed.ops.forEach(({ op, args }, k) => {
    settle();
    const key = Number(args[0]);
    const value = args.length > 1 ? Number(args[1]) : key;
    const title = op === "put" ? `Put ${key}${args.length > 1 ? ` = ${value}` : ""}` : `Get ${key}`;
    b.beginPhase(`${k + 1}. ${title}`);
    const hitId = map.get(key);
    if (hitId !== undefined) {
      bucket(key).state = "active";
      L.get(hitId).state = "active";
      emit(
        "lookup",
        `${title.toLowerCase()}: the map has key ${key} and points straight at its node. O(1), no search through the list.`,
        [hitId],
        { visits: 1, compares: 1 },
      );
      if (op === "put") {
        const n = L.get(hitId);
        n.note = value !== key ? `= ${value}` : undefined;
        n.state = "moving";
        emit("update", `Key ${key} exists: update its value to ${value}.`, [hitId], { writes: 1 });
        moveToFront(hitId, `Using a key makes it the most recent.`);
      } else {
        moveToFront(
          hitId,
          `Hit: get returns ${L.get(hitId).note ? L.get(hitId).note!.slice(2) : key}.`,
        );
      }
    } else if (op === "get") {
      emit("miss", `get ${key}: the map has no key ${key}. Miss: return -1. Nothing moves.`, [], {
        visits: 1,
      });
    } else {
      emit("lookup", `put ${key}: the map has no key ${key} yet, so it's a new entry.`, [], {
        visits: 1,
      });
      if (map.size >= capacity) {
        const victim = tail!;
        const vKey = Number(keyOf(victim));
        L.get(victim).state = "rejected";
        bucket(vKey).state = "rejected";
        emit(
          "evict",
          `The cache is full (${map.size}/${capacity}). Evict the least recently used entry: the tail, key ${vKey}.`,
          [victim],
        );
        unlink(victim);
        L.remove(victim);
        const slot = slotOf.get(vKey)!;
        L.buckets![slot] = { key: null, target: null, state: "idle" };
        map.delete(vKey);
        slotOf.delete(vKey);
        settle();
        emit(
          "evict",
          `Unlink the tail (O(1): we hold a tail pointer) and delete key ${vKey} from the map.`,
          [],
          { writes: 3 },
        );
      }
      const id = L.create(String(key), -1, -1.2, value !== key ? `= ${value}` : undefined);
      L.get(id).state = "moving";
      const slot = L.buckets!.findIndex((x) => x.key === null);
      L.buckets![slot] = { key: String(key), target: id, state: "moving" };
      map.set(key, id);
      slotOf.set(key, slot);
      emit(
        "insert",
        `Create a node for key ${key} and add it to the map, pointing at the node.`,
        [id],
        { writes: 2 },
      );
      pushFront(id);
      L.get(id).y = 0;
      L.layoutRow();
      ptrs();
      emit(
        "to-head",
        `Link it in at the head: it's the most recently used. Cache: ${order().join(" → ")} (${map.size}/${capacity}).`,
        [id],
        { writes: 3 },
      );
    }
    b.endPhase();
  });
  settle();
  emit(
    "init",
    `Done. Most to least recently used: ${order().join(" → ") || "(empty)"}. Every get and put was O(1).`,
    [],
  );
  return b.build(order().join(" ") || "empty");
}
