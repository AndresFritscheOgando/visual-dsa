import { TraceBuilder } from "../../engine/builder";
import { LinkedModel } from "../../engine/linkedModel";
import type { SettingValues } from "../../engine/module";
import { createRng, randInt } from "../../engine/rng";
import type { LinkedSnapshot, LinkedStatic } from "../../engine/types";

export const ENTRY_OPTIONS = [
  { value: "none", label: "No cycle" },
  ...Array.from({ length: 20 }, (_, i) => ({ value: String(i), label: `Node ${i}` })),
];

/** Rho layout in node slots: a straight tail into a loop whose leftmost point is the entry. */
export function rhoLayout(n: number, entry: number): [number, number][] {
  if (entry < 0) return Array.from({ length: n }, (_, i) => [i, 0]);
  const loop = n - entry;
  const r = Math.max(0.75, (loop * 1.05) / (2 * Math.PI));
  const out: [number, number][] = [];
  for (let i = 0; i < entry; i++) out.push([i, 0]);
  for (let k = 0; k < loop; k++) {
    // Start at the leftmost point and go clockwise over the top.
    const a = Math.PI - (2 * Math.PI * k) / loop;
    out.push([entry + r + r * Math.cos(a), r * Math.sin(a) * 0.9]);
  }
  return out;
}

export function trace(values: SettingValues) {
  const n = Math.min(20, Math.max(4, Number(values.length ?? 10)));
  const rawEntry = String(values.entry ?? "3");
  const asked = rawEntry === "none" ? -1 : Number.parseInt(rawEntry, 10);
  const entry = Number.isFinite(asked) ? Math.min(n - 1, asked) : -1;
  const clamped = entry !== asked && rawEntry !== "none";
  const rng = createRng(Number(values.seed ?? 1));
  const L = new LinkedModel(false);
  const pos = rhoLayout(n, entry);
  const ids: number[] = [];
  for (let i = 0; i < n; i++) ids.push(L.create(String(randInt(rng, 1, 99)), pos[i][0], pos[i][1]));
  for (let i = 0; i + 1 < n; i++) L.get(ids[i]).next = ids[i + 1];
  if (entry >= 0) L.get(ids[n - 1]).next = ids[entry];
  L.head = ids[0];
  const b = new TraceBuilder<LinkedSnapshot, LinkedStatic>("linked", {
    doubly: false,
    bucketView: false,
  });
  const index = new Map(ids.map((id, i) => [id, i]));
  const name = (id: number) => `node ${index.get(id)} (${L.get(id).label})`;
  const emit = (
    anchor: string,
    caption: string,
    focus: number[],
    ops: { compares?: number; writes?: number; visits?: number } = {},
  ) => b.emit(L.snapshot(), { kind: anchor, anchor, caption, focus, ops });

  let slow: number | null = L.head;
  let fast: number | null = L.head;
  L.point("head", L.head, "special");
  L.point("slow", slow, "frontier");
  L.point("fast", fast, "moving");
  emit(
    "init",
    `${n} nodes${clamped ? ` (cycle entry clamped to node ${entry})` : ""}. Does following next ever loop? Floyd's idea: send slow one step and fast two steps at a time. If there's a loop, fast laps slow and they meet; if not, fast hits null.`,
    [L.head],
  );

  let met: number | null = null;
  let rounds = 0;
  b.phase("Race to meet", () => {
    for (;;) {
      const f1 = fast === null ? null : L.get(fast).next;
      if (fast === null || f1 === null) {
        L.point("fast", null, "rejected", L.maxX() + 1);
        emit(
          "no-cycle",
          `fast${fast === null ? "" : ".next"} is null: fast fell off the end. A list with a loop has no end, so there is no cycle.`,
          [],
          { compares: fast === null ? 1 : 2 },
        );
        return;
      }
      L.clear();
      slow = L.get(slow!).next;
      fast = L.get(f1).next;
      rounds++;
      L.point("slow", slow, "frontier");
      L.point("fast", fast, "moving", L.maxX() + 1);
      if (slow !== null) L.get(slow).state = "frontier";
      if (fast !== null) L.get(fast).state = "moving";
      if (fast !== null && slow === fast) {
        L.get(slow!).state = "special";
        met = slow;
        emit(
          "meet",
          `slow → ${name(slow!)}, fast → the same node. They meet after ${rounds} rounds: there is a cycle. Inside the loop fast gains one node per round, so it can't jump over slow.`,
          [slow!],
          { compares: 3, visits: 3 },
        );
        return;
      }
      emit(
        "move",
        `Round ${rounds}: slow moves 1 to ${name(slow!)}, fast moves 2 to ${fast === null ? "null" : name(fast)}. Not the same node yet.`,
        [slow!, ...(fast !== null ? [fast] : [])],
        { compares: 3, visits: 3 },
      );
    }
  });

  if (met !== null) {
    b.phase("Find cycle start", () => {
      L.clear();
      L.get(met!).state = "special";
      slow = L.head;
      L.point("slow", slow, "frontier");
      emit(
        "reset",
        `Put slow back at head; leave fast at the meeting point. Now move both one step at a time: the distance from head to the entry equals the distance from the meeting point to the entry, going around the loop.`,
        [slow!, fast!],
        { visits: 1 },
      );
      let moved = false;
      while (slow !== fast) {
        moved = true;
        slow = L.get(slow!).next;
        fast = L.get(fast!).next;
        L.clear();
        L.get(met!).state = "special";
        L.point("slow", slow, "frontier");
        L.point("fast", fast, "moving");
        L.get(slow!).state = "frontier";
        L.get(fast!).state = "moving";
        if (slow === fast) break;
        emit(
          "walk",
          `Both step once: slow at ${name(slow!)}, fast at ${name(fast!)}.`,
          [slow!, fast!],
          {
            compares: 1,
            visits: 2,
          },
        );
      }
      L.clear();
      L.get(slow!).state = "done";
      emit(
        "entry",
        `They meet again at ${name(slow!)}: that is where the cycle starts.`,
        [slow!],
        moved ? { compares: 1, visits: 2 } : { compares: 1 },
      );
    });
  }

  b.phase("Result", () => {
    emit(
      "result",
      met === null
        ? `No cycle: following next from head reaches null after ${n} nodes. O(n) time, two pointers of extra space.`
        : `Cycle detected and its entry is node ${entry} (value ${L.get(ids[entry]).label}). O(n) time and O(1) space: no set of visited nodes needed.`,
      met === null ? [] : [ids[entry]],
    );
  });
  return b.build(met === null ? "No cycle" : `Cycle enters at node ${entry}`);
}
