import { TraceBuilder } from "../../engine/builder";
import { type OpGrammar, parseOpSequence, parseReport } from "../../engine/inputs";
import type { SettingValues } from "../../engine/module";
import type {
  BucketEntrySnap,
  BucketSnapshot,
  BucketStatic,
  BucketTableSnap,
  VisualState,
} from "../../engine/types";

export const DEFAULT_OPS =
  "put apple 3, put pear 5, put fig 2, put plum 7, get pear, put kiwi 1, delete fig, get fig, put lime 4";
export const MAX_ENTRIES = 24;
export const MAX_OPS = 40;

const GRAMMAR: OpGrammar = {
  put: { shapes: [["word", "int"]], aliases: ["set", "insert", "p"] },
  get: { shapes: [["word"]], aliases: ["find", "lookup", "g"] },
  delete: { shapes: [["word"]], aliases: ["remove", "del", "d"] },
};

export function parseHashOps(text: string) {
  return parseOpSequence(text, GRAMMAR, { maxOps: MAX_OPS, maxWord: 10, min: 0, max: 999 });
}

/** The deliberately simple, visible hash: the sum of the character codes. */
export function simpleHash(key: string): number {
  let h = 0;
  for (const ch of key) h += ch.charCodeAt(0);
  return h;
}

interface Entry {
  id: number;
  key: string;
  value: number;
  state: VisualState;
}
interface Table {
  id: number;
  capacity: number;
  depth: number;
  chains: number[][];
  states: VisualState[];
}

/** One run's raw trace plus the static data computed after it (every table and chain length). */
export function trace(values: SettingValues) {
  let parsed = parseHashOps(String(values.ops ?? DEFAULT_OPS));
  if (parsed.ops.length === 0) parsed = parseHashOps(DEFAULT_OPS);
  const cap0 = String(values.capacity) === "8" ? 8 : 4;
  const lf = String(values.threshold ?? "0.75") === "off" ? 0 : 0.75;

  const entries = new Map<number, Entry>();
  let nextEntry = 0;
  const tables: Table[] = [];
  const allTables: { id: number; capacity: number }[] = [];
  let maxChain = 1;
  const newTable = (capacity: number): Table => {
    const t: Table = {
      id: allTables.length,
      capacity,
      depth: 0,
      chains: Array.from({ length: capacity }, () => []),
      states: new Array(capacity).fill("idle"),
    };
    allTables.push({ id: t.id, capacity });
    tables.push(t);
    return t;
  };
  let cur = newTable(cap0);
  let probe: BucketSnapshot["probe"];
  let hash: string | undefined;
  let size = 0;

  const st: BucketStatic = { tables: allTables, maxEntries: 1, maxChain: 1 };
  const b = new TraceBuilder<BucketSnapshot, BucketStatic>("bucket", st);
  const snap = (): BucketSnapshot => {
    const es: BucketEntrySnap[] = [];
    for (const t of tables)
      t.chains.forEach((chain, bucket) => {
        maxChain = Math.max(maxChain, chain.length);
        chain.forEach((id, slot) => {
          const e = entries.get(id)!;
          es.push({
            id,
            key: e.key,
            value: String(e.value),
            state: e.state,
            table: t.id,
            bucket,
            slot,
          });
        });
      });
    return {
      tables: tables.map(
        (t): BucketTableSnap => ({
          id: t.id,
          capacity: t.capacity,
          depth: t.depth,
          states: [...t.states],
        }),
      ),
      entries: es,
      probe: probe ? { ...probe } : undefined,
      hash,
    };
  };
  const emit = (
    anchor: string,
    caption: string,
    focus: number[],
    ops: { compares?: number; writes?: number; visits?: number } = {},
  ) => b.emit(snap(), { kind: anchor, anchor, caption, focus, ops });
  const clear = () => {
    for (const t of tables) t.states.fill("idle");
    for (const e of entries.values()) e.state = "idle";
  };
  const load = () => `${size}/${cur.capacity} = ${(size / cur.capacity).toFixed(2)}`;
  const sumText = (key: string) =>
    key.length <= 6 ? [...key].map((ch) => ch.charCodeAt(0)).join(" + ") : "…";

  const report = parseReport(parsed, MAX_OPS);
  emit(
    "hash",
    `A hash table with separate chaining: ${cap0} buckets, each holding a chain of entries. A key's bucket is hash(key) % capacity, so finding it needs no search through the other buckets.${lf ? " The table doubles when the load factor passes 0.75." : " Resizing is off."}${report ? ` ${report}` : ""}`,
    [],
  );

  /** Hash `key`, walk to its bucket and along the chain. Returns [bucket, chain index or -1]. */
  const locate = (key: string, verb: string): [number, number] => {
    const h = simpleHash(key);
    const bk = h % cur.capacity;
    probe = { key, table: cur.id, bucket: null, slot: 0, state: "moving" };
    hash = `hash("${key}") = ${h}    ${h} % ${cur.capacity} = ${bk}`;
    emit(
      "hash",
      `${verb}: hash("${key}") = ${sumText(key)} = ${h}, and ${h} % ${cur.capacity} = ${bk}. Bucket ${bk}.`,
      [],
    );
    cur.states[bk] = "active";
    probe = { key, table: cur.id, bucket: bk, slot: -1, state: "moving" };
    const chain = cur.chains[bk];
    emit(
      "probe",
      chain.length
        ? `Jump straight to bucket ${bk}: its chain has ${chain.length} entr${chain.length > 1 ? "ies" : "y"} to check.`
        : `Jump straight to bucket ${bk}: it's empty.`,
      [bk],
      { visits: 1 },
    );
    for (let i = 0; i < chain.length; i++) {
      const e = entries.get(chain[i])!;
      e.state = "active";
      probe = { key, table: cur.id, bucket: bk, slot: i, state: "moving" };
      if (e.key === key) return [bk, i];
      emit("chain", `"${e.key}" ≠ "${key}": next entry in the chain.`, [bk], { compares: 1 });
      e.state = "visited";
    }
    return [bk, -1];
  };

  const resize = () => {
    const old = cur;
    const fresh = newTable(old.capacity * 2);
    b.beginPhase(`Resize to ${fresh.capacity}`);
    old.depth = 1;
    clear();
    probe = undefined;
    hash = undefined;
    emit(
      "resize",
      `Load factor ${load()} > 0.75: chains are getting long. Allocate ${fresh.capacity} buckets and move every entry. Its bucket changes, because it depends on the capacity.`,
      [],
    );
    cur = fresh;
    let moved = 0;
    old.chains.forEach((chain, bk) => {
      while (chain.length) {
        const id = chain.shift()!;
        const e = entries.get(id)!;
        const h = simpleHash(e.key);
        const nb = h % fresh.capacity;
        clear();
        old.states[bk] = "visited";
        fresh.states[nb] = "active";
        e.state = "moving";
        fresh.chains[nb].push(id);
        moved++;
        hash = `hash("${e.key}") = ${h}    ${h} % ${fresh.capacity} = ${nb}`;
        emit(
          "rehash",
          `"${e.key}": ${h} % ${fresh.capacity} = ${nb}${nb === bk ? ` (same bucket as before)` : ` (was bucket ${bk})`}.`,
          [nb],
          { writes: 1 },
        );
      }
    });
    clear();
    hash = undefined;
    tables.splice(tables.indexOf(old), 1);
    emit(
      "resize",
      `All ${moved} entries moved; load factor now ${load()}. A resize costs O(n), but doubling makes it rare, so puts stay O(1) on average.`,
      [],
    );
    b.endPhase();
  };

  parsed.ops.forEach(({ op, args }, k) => {
    const key = String(args[0]);
    clear();
    probe = undefined;
    hash = undefined;
    const label =
      op === "put" ? `Put ${key} = ${args[1]}` : op === "get" ? `Get ${key}` : `Delete ${key}`;
    b.beginPhase(`${k + 1}. ${label}`);
    const [bk, i] = locate(
      key,
      label.replace(/^(\w+)/, (w) => w.toLowerCase()),
    );
    const chain = cur.chains[bk];
    let grew = false;
    if (op === "put") {
      const v = Number(args[1]);
      if (i >= 0) {
        const e = entries.get(chain[i])!;
        const old = e.value;
        e.value = v;
        e.state = "moving";
        probe = undefined;
        emit(
          "update",
          `Found "${key}": update its value ${old} → ${v}. Size stays ${size}.`,
          [bk],
          {
            compares: 1,
            writes: 1,
          },
        );
      } else if (size >= MAX_ENTRIES) {
        probe = undefined;
        emit("missing", `The table holds ${MAX_ENTRIES} entries, the cap here: put skipped.`, [bk]);
      } else {
        const id = nextEntry++;
        entries.set(id, { id, key, value: v, state: "moving" });
        chain.push(id);
        size++;
        probe = undefined;
        emit(
          "insert",
          `"${key}" isn't in the chain: append it to bucket ${bk}. Size ${size}, load factor ${load()}.`,
          [bk],
          { writes: 1 },
        );
        grew = true;
      }
    } else if (op === "get") {
      probe = undefined;
      if (i >= 0) {
        const e = entries.get(chain[i])!;
        e.state = "done";
        emit("found", `Found "${key}" → ${e.value}.`, [bk], { compares: 1 });
      } else {
        cur.states[bk] = "rejected";
        emit(
          "missing",
          `End of bucket ${bk}'s chain: "${key}" isn't in the table (get returns nothing).`,
          [bk],
        );
      }
    } else if (i >= 0) {
      const e = entries.get(chain[i])!;
      e.state = "rejected";
      probe = undefined;
      emit("remove", `Found "${key}": unlink it from bucket ${bk}'s chain.`, [bk], {
        compares: 1,
        writes: 1,
      });
      chain.splice(i, 1);
      entries.delete(e.id);
      size--;
      clear();
      emit("remove", `Removed. Size ${size}, load factor ${load()}.`, [bk]);
    } else {
      probe = undefined;
      cur.states[bk] = "rejected";
      emit("missing", `"${key}" isn't in bucket ${bk}'s chain: nothing to delete.`, [bk]);
    }
    b.endPhase();
    if (grew && lf && size > cur.capacity * lf) resize();
  });

  clear();
  probe = undefined;
  hash = undefined;
  emit(
    "hash",
    `Done: ${size} entr${size === 1 ? "y" : "ies"} in ${cur.capacity} buckets (load factor ${load()}). Longest chain: ${Math.max(...cur.chains.map((c) => c.length))}.`,
    [],
  );
  st.maxEntries = Math.max(1, nextEntry);
  st.maxChain = maxChain;
  return b.build(`${size} entries, capacity ${cur.capacity}`);
}
