import { TraceBuilder } from "../../engine/builder";
import { type OpGrammar, parseOpSequence, parseReport } from "../../engine/inputs";
import type { SettingValues } from "../../engine/module";
import type { TreeNodeSnap, TreeSnapshot, TreeStatic, VisualState } from "../../engine/types";

export const DEFAULT_OPS =
  "insert cat, insert car, insert cart, insert dog, search car, search ca, prefix ca, insert do, prefix do";
export const MAX_OPS = 12;
export const MAX_LETTERS = 10;

const GRAMMAR: OpGrammar = {
  insert: { shapes: [["word"]], aliases: ["i", "add"] },
  search: { shapes: [["word"]], aliases: ["s", "find", "contains"] },
  prefix: { shapes: [["word"]], aliases: ["p", "startswith", "starts"] },
};

export function parseTrieOps(text: string) {
  return parseOpSequence(text, GRAMMAR, {
    maxOps: MAX_OPS,
    maxWord: MAX_LETTERS,
    wordPattern: /^[a-z]+$/,
  });
}

interface TrieNode {
  id: number;
  letter: string;
  prefix: string;
  children: Map<string, number>;
  end: boolean;
  state: VisualState;
}

export function trace(values: SettingValues) {
  let parsed = parseTrieOps(String(values.ops ?? DEFAULT_OPS));
  if (parsed.ops.length === 0) parsed = parseTrieOps(DEFAULT_OPS);
  const nodes: TrieNode[] = [];
  const create = (letter: string, prefix: string): TrieNode => {
    const n: TrieNode = {
      id: nodes.length,
      letter,
      prefix,
      children: new Map(),
      end: false,
      state: "idle",
    };
    nodes.push(n);
    return n;
  };
  const root = create("", "");
  let probe: TreeSnapshot["probe"];

  const snapshot = (): TreeSnapshot => ({
    root: 0,
    nodes: nodes.map(
      (n): TreeNodeSnap => ({
        id: n.id,
        value: 0,
        state: n.state,
        left: null,
        right: null,
        // Words read under their end-of-word nodes; inner prefixes would crowd the edge letters.
        note: n.id === 0 ? "root" : n.end ? n.prefix : "",
        children: [...n.children.entries()]
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([, id]) => id),
        edge: n.letter,
        end: n.end,
        label: "",
      }),
    ),
    probe: probe ? { ...probe } : undefined,
  });
  const b = new TraceBuilder<TreeSnapshot, TreeStatic>("tree", { nary: true });
  const emit = (
    kind: string,
    caption: string,
    focus: number[],
    ops: { compares?: number; writes?: number; visits?: number } = {},
    anchor = kind,
  ) => b.emit(snapshot(), { kind, anchor, caption, focus, ops });
  const clear = () => {
    for (const n of nodes) n.state = "idle";
  };

  const report = parseReport(parsed, MAX_OPS);
  emit(
    "start",
    `A trie stores words letter by letter: each edge is one letter, and a word is a path from the root to a node marked "end of word". ${parsed.ops.length} operations queued.${report ? ` ${report}` : ""}`,
    [0],
    {},
    "walk",
  );

  parsed.ops.forEach(({ op, args }, i) => {
    const word = String(args[0]);
    clear();
    b.beginPhase(`${i + 1}. ${op[0].toUpperCase()}${op.slice(1)} "${word}"`);
    let cur = root;
    cur.state = "active";
    probe = { value: 0, at: 0, state: "moving", label: word };
    emit(
      "walk",
      `${op === "insert" ? "Insert" : op === "search" ? "Search for" : "Prefix check for"} "${word}": start at the root and follow one letter at a time.`,
      [0],
      { visits: 1 },
    );
    let failed = false;
    for (let k = 0; k < word.length; k++) {
      const ch = word[k];
      const rest = word.slice(k + 1);
      const childId = cur.children.get(ch);
      cur.state = "visited";
      if (childId !== undefined) {
        cur = nodes[childId];
        cur.state = "active";
        probe = { value: 0, at: cur.id, state: "moving", label: rest || word };
        emit(
          "walk",
          `"${word.slice(0, k + 1)}": the '${ch}' edge already exists, follow it.`,
          [cur.id],
          { compares: 1, visits: 1 },
        );
      } else if (op === "insert") {
        const n = create(ch, cur.prefix + ch);
        cur.children.set(ch, n.id);
        cur = n;
        cur.state = "moving";
        probe = { value: 0, at: cur.id, state: "moving", label: rest || word };
        emit("create", `No '${ch}' edge yet: create a new node for "${n.prefix}".`, [cur.id], {
          compares: 1,
          writes: 1,
          visits: 1,
        });
      } else {
        cur.state = "rejected";
        probe = { value: 0, at: cur.id, state: "rejected", label: word };
        emit(
          "missing",
          `No '${ch}' edge after "${word.slice(0, k)}": no word starts with "${word.slice(0, k + 1)}", so ${op === "search" ? `"${word}" is not in the trie` : `the prefix check says no`}.`,
          [cur.id],
          { compares: 1 },
        );
        failed = true;
        break;
      }
    }
    if (!failed) {
      if (op === "insert") {
        if (cur.end) {
          cur.state = "done";
          probe = { value: 0, at: cur.id, state: "done", label: word };
          emit("dup", `"${word}" was already marked as a word: nothing changes.`, [cur.id], {
            compares: 1,
          });
        } else {
          cur.end = true;
          cur.state = "done";
          probe = { value: 0, at: cur.id, state: "done", label: word };
          emit(
            "mark-end",
            `Mark this node as the end of "${word}". Shared letters cost nothing: only new letters made new nodes.`,
            [cur.id],
            { compares: 1, writes: 1 },
          );
        }
      } else if (op === "search") {
        if (cur.end) {
          cur.state = "done";
          probe = { value: 0, at: cur.id, state: "done", label: word };
          emit(
            "found",
            `Every letter matched and this node is marked end-of-word: "${word}" is in the trie.`,
            [cur.id],
            { compares: 1 },
          );
        } else {
          cur.state = "rejected";
          probe = { value: 0, at: cur.id, state: "rejected", label: word };
          emit(
            "not-word",
            `Every letter matched, but no word ends here: search("${word}") is false. A prefix check would say yes; the end-of-word mark is the only difference.`,
            [cur.id],
            { compares: 1 },
          );
        }
      } else {
        cur.state = "done";
        probe = { value: 0, at: cur.id, state: "done", label: word };
        emit(
          "prefix-yes",
          `Every letter of "${word}" was found: some word starts with it. Unlike search, a prefix check doesn't look at the end-of-word mark.`,
          [cur.id],
        );
      }
    }
    probe = undefined;
    b.endPhase();
  });

  clear();
  probe = undefined;
  const words = nodes.filter((n) => n.end).map((n) => n.prefix);
  emit(
    "end",
    `Done: ${words.length} word${words.length === 1 ? "" : "s"} stored in ${nodes.length - 1} letter nodes (${words.sort().join(", ") || "none"}).`,
    [],
    {},
    "walk",
  );
  return b.build(`${words.length} words, ${nodes.length - 1} nodes`);
}
