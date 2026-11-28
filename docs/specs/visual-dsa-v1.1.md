# visual-dsa — v1.1 Build Spec: library expansion

Status: approved (grilling session, 2026-11-28) · implemented 2026-11-28
Builds on [visual-dsa-v1.md](./visual-dsa-v1.md). Everything in v1 still applies
(trace model, timeline, camera, captions, code panel, visual language, settings, limits,
progress, content, graphics contract, quality gates) unless this spec says otherwise.
Terms follow [GLOSSARY.md](../../GLOSSARY.md).

## 1. Goal and scope

- **Goal:** interview coverage. Add the patterns and structures interviews actually
  test; curriculum staples only where they come cheap.
- **Batch:** exactly **10 new algorithms**, catalog total 12 → 22.
- **Bar:** every new algorithm meets the full v1 bar: trace, 5 synced code languages,
  captions, chapters, settings, URL state, all six content sections, thumbnail,
  Vitest + snippet tests + Playwright smoke. No "lite" entries.
- **Races:** no new race kinds. None of the 10 joins an existing race; the compare page
  is unchanged.

## 2. Domain additions

### 2.1 Patterns

A **pattern** is a technique (sliding window, fast & slow pointers…) taught as an
algorithm named after the technique, run on **one fixed example problem** with editable
input. No setting switches between example problems; other example problems are
mentioned as text in "Pitfalls & interview tips". Every pattern belongs to the
`patterns` family, whatever its example problem is about.

### 2.2 Families

11 families (6 new). The `Family` type, catalog filters, home tiles and i18n labels all
follow this list:

| Family                    | v1 algorithms                         | v1.1 algorithms                      |
| ------------------------- | ------------------------------------- | ------------------------------------ |
| sorting                   | bubble, insertion, merge, quick, heap | —                                    |
| searching                 | binary search                         | —                                    |
| pathfinding               | BFS, DFS, Dijkstra, A*                | —                                    |
| trees                     | BST, AVL                              | trie                                 |
| graphs (new)              | —                                     | topological sort                     |
| dynamic programming (new) | —                                     | LCS, 0/1 knapsack                    |
| lists (new)               | —                                     | linked list                          |
| hashing (new)             | —                                     | hash table, LRU cache                |
| strings (new)             | —                                     | KMP                                  |
| patterns (new)            | —                                     | fast & slow pointers, sliding window |

- BFS/DFS/Dijkstra stay in **pathfinding** even when run on a graph. **graphs** is for
  graph algorithms that don't find a path (orderings, spanning trees).
- The i18n label "Pathfinding & graphs" becomes "Pathfinding"; "Graphs" is its own label.
- Family ids in code: `sorting | searching | pathfinding | trees | graphs | dp | lists |
  hashing | strings | patterns` (display label "Dynamic programming" for `dp`).

### 2.3 Operations

The four operation kinds stay **compare, swap, write, visit**; the race clock definition
is unchanged. New kinds of work map onto them:

| Work                                         | Counted as                   |
| -------------------------------------------- | ---------------------------- |
| DP cell filled                               | write                        |
| Each earlier DP cell read to fill it         | visit                        |
| Choosing between candidates (max/min, match) | compare                      |
| Re-pointing a link                           | write                        |
| Walking a pointer to a node                  | visit                        |
| Probing a hash bucket                        | visit                        |
| Checking a key against an entry              | compare                      |
| Inserting / updating / removing an entry     | write                        |
| Checking one character against another       | compare                      |
| Writing a failure-table / in-degree value    | write                        |
| Sliding a window or pattern                  | no cost                      |
| Computing a hash value                       | no cost (shown, not counted) |

## 3. Catalog additions

| #   | Slug                 | Title                      | Kind           | Family   | Stage                    |
| --- | -------------------- | -------------------------- | -------------- | -------- | ------------------------ |
| 1   | `topological-sort`   | Topological sort           | algorithm      | graphs   | graph (directed)         |
| 2   | `trie`               | Trie                       | data structure | trees    | tree (n-ary)             |
| 3   | `lcs`                | Longest common subsequence | algorithm      | dp       | **table**                |
| 4   | `knapsack`           | 0/1 knapsack               | algorithm      | dp       | **table**                |
| 5   | `kmp`                | KMP string matching        | algorithm      | strings  | **string**               |
| 6   | `sliding-window`     | Sliding window             | pattern        | patterns | **string**               |
| 7   | `linked-list`        | Linked list                | data structure | lists    | **linked**               |
| 8   | `fast-slow-pointers` | Fast & slow pointers       | pattern        | patterns | **linked**               |
| 9   | `hash-table`         | Hash table                 | data structure | hashing  | **bucket**               |
| 10  | `lru-cache`          | LRU cache                  | data structure | hashing  | **linked** + bucket view |

Saved for the next batch: two pointers, backtracking (N-Queens on the grid),
union-find / Kruskal MST, coin change, edit distance, Rabin–Karp, top-k with a heap,
monotonic stack.

## 4. Stages

`StageKind` grows to `array | grid | graph | tree | table | linked | bucket | string`.
All new stages use the v1 semantic states (§2.6 of v1), the graphics contract (§4.1 of
v1), fit-to-bounds camera, instancing where counts get large, drei `<Text>` labels that
fade past ~40 elements, and `focus` ids for the cinematic camera.

### 4.1 Table stage (new)

- A 2D matrix of cell tiles with row and column headers (characters, items, capacities).
  Unfilled cells idle and flat; the cell being filled is `moving` (lifted); cells it
  reads are `active`; filled cells settle with their value label.
- **Dependency arrows** from each read cell into the cell being filled, shown for the
  current step only.
- **Traceback:** a final chapter walks the answer path back through the table; path
  cells go `done`, the reconstructed answer builds up in a result strip under the table.
- Cinematic camera follows the current row.

### 4.2 String stage (new)

- Character tiles in a row (the text), with index labels. An optional second row holds
  a pattern whose horizontal offset interpolates as it slides, so jumps are visible.
- **Window brackets** (`left`, `right`) and named markers above tiles, like ArrayStage
  markers.
- Up to two auxiliary rows under the text: a value table (KMP failure table) or a
  "seen characters" strip (sliding window), each with its own labels.
- May share ArrayStage internals, but has its own snapshot type and stage component.

### 4.3 Linked stage (new)

- Nodes as tiles with a value and a **next** arrow (and **prev** for doubly linked
  lists), drawn as curved tubes. Re-pointing animates the arrow's head from the old
  target to the new one, so the timeline can scrub it both ways.
- Named **pointer markers** float above nodes: `head`, `tail`, `prev`, `curr`, `next`,
  `slow`, `fast`. `null` is drawn as a ground marker the arrow can point at.
- Deterministic layouts: a straight row for lists; a **rho** (tail into a loop) for
  lists with a cycle.
- Optional **bucket view** (a flag on the trace's static data, the same mechanism as
  heap sort's heap view in ArrayStage): a bucket column beside the list whose entries
  point at list nodes. Used only by LRU cache.

### 4.4 Bucket stage (new)

- A column of numbered bucket slots; each bucket grows a sideways chain of entry tiles
  (key → value).
- Each operation shows the key, its computed hash and `hash % capacity`, then the key
  travelling to its bucket and walking the chain.
- **Resize:** the old table and the doubled new table sit on two depth layers (like v1
  recursion layers); entries move one by one from the old to the new.

### 4.5 Existing-stage extensions

- **GraphStage:** directed edges (arrowheads), a per-node badge (in-degree), and an
  output strip for the resulting order. Undirected rendering is unchanged.
- **TreeStage:** an n-ary layout (any number of children per node, ordered by key),
  edge labels (the trie's letters), and an end-of-word marker on nodes. The binary
  layout for BST/AVL/heap is unchanged.

## 5. Algorithms

Settings below come on top of the v1 universal settings. All are URL-encoded.
Chapters are the phases the viewer can jump between.

### 5.1 Topological sort — Kahn's algorithm

- **Settings:** graph preset `courses` (default, a hand-authored ~10-node prerequisite
  DAG), `build` (package dependencies), `cyclic` (contains a cycle), `generated` (seeded
  DAG, 5–20 nodes).
- **Chapters:** Count in-degrees → Process `<node>` (one per dequeue) → Result or cycle
  found.
- **Shows:** the queue of ready nodes, in-degree badges dropping as edges are removed,
  the order building up in the output strip. On `cyclic`, nodes never freed go
  `rejected` and the caption explains why no order exists.
- **Complexity:** O(V + E) time, O(V) space. The DFS-postorder variant is covered in the
  content, not as a setting.
- **Prerequisites:** bfs. **Related:** dfs.

### 5.2 Trie

- **Settings:** operation sequence (text, like BST), default
  `insert cat, insert car, insert cart, insert dog, search car, search ca, prefix ca,
  insert do, prefix do`. Caps: 12 words, 10 letters each.
- **Chapters:** one per operation.
- **Shows:** a walk letter by letter; new nodes grow in (`moving`); end-of-word nodes
  marked; `search` vs `prefix` differ only in the final end-of-word check, and the
  caption says so.
- **Complexity:** O(L) per operation, O(total letters) space.
- **Prerequisites:** bst. **Related:** hash-table.

### 5.3 Longest common subsequence

- **Settings:** string A (default `ABCBDAB`), string B (default `BDCABA`). Cap: 12
  characters each.
- **Chapters:** Fill row `i` (one per row) → Trace back.
- **Shows:** match cells pull diagonally (+1), others take max of up/left; dependency
  arrows; traceback builds the subsequence.
- **Complexity:** O(n·m) time and space.
- **Prerequisites:** none. **Related:** knapsack.

### 5.4 0/1 knapsack

- **Settings:** items as `weight:value` list (default `1:1, 3:4, 4:5, 5:7`), capacity
  (default 7). Caps: 8 items, capacity 15.
- **Chapters:** Consider item `k` (one per row) → Trace back.
- **Shows:** each cell compares "skip" (cell above) against "take" (value + cell up and
  left by the weight), with both read cells highlighted; traceback marks chosen items.
- **Complexity:** O(n·W) time and space (O(W) with one row, covered in content).
- **Prerequisites:** lcs. **Related:** lcs.

### 5.5 KMP string matching

- **Settings:** text (default `ABABDABACDABABCABAB`), pattern (default `ABABCABAB`).
  Caps: text 40, pattern 12.
- **Chapters:** Build failure table → Search (one chapter per match found, plus the
  scan before it).
- **Shows:** the failure table filled in an auxiliary row; on a mismatch the pattern
  jumps by the failure value instead of one position, and the caption says how many
  comparisons that saved.
- **Complexity:** O(n + m) time, O(m) space.
- **Prerequisites:** none. **Related:** sliding-window.

### 5.6 Sliding window (pattern)

- **Example problem:** longest substring without repeating characters.
- **Settings:** text (default `abcabcbbpwwkew`). Cap: 40.
- **Chapters:** one per window shrink (each time `left` has to move), plus Result.
- **Shows:** `right` expands, the seen-characters strip records last positions, a repeat
  makes `left` jump past it; the best window so far stays outlined.
- **Complexity:** O(n) time, O(alphabet) space.
- **Prerequisites:** hash-table. **Related:** kmp, fast-slow-pointers.

### 5.7 Linked list

- **Settings:** operation sequence (text), default
  `append 4, append 8, append 15, prepend 2, insert 6 at 2, delete 8, find 15, reverse`.
  Cap: 12 nodes.
- **Chapters:** one per operation; `reverse` gets its own chapter with `prev`/`curr`/
  `next` markers.
- **Shows:** walking to a position (visits), the exact order of re-pointing in insert
  and delete, and the in-place reversal one link at a time.
- **Complexity:** O(n) access/search, O(1) insert/delete at a known node, O(n) reverse.
- **Prerequisites:** none. **Related:** fast-slow-pointers, lru-cache.

### 5.8 Fast & slow pointers (pattern)

- **Example problem:** detect a cycle in a linked list and find where it starts
  (Floyd).
- **Settings:** list length (4–20, default 10), cycle entry (`none` or a node index,
  default 3), seed for values.
- **Chapters:** Race to meet → Find cycle start (skipped with `none`) → Result.
- **Shows:** `fast` moves two nodes per step, `slow` one, on the rho layout; meeting
  point marked; second phase resets one pointer to `head` and both walk one step until
  they meet at the entry.
- **Complexity:** O(n) time, O(1) space.
- **Prerequisites:** linked-list. **Related:** sliding-window.

### 5.9 Hash table — separate chaining

- **Settings:** operation sequence (text), default
  `put apple 3, put pear 5, put fig 2, put plum 7, get pear, put kiwi 1, delete fig,
  get fig, put lime 4`; initial capacity (4 or 8, default 4); resize threshold (load
  factor 0.75 default, or `off`). Cap: 24 entries.
- **Hash function:** a simple, visible one (sum of character codes), shown in the
  caption. The content explains why real tables use better ones.
- **Chapters:** one per operation; a resize is its own chapter.
- **Complexity:** O(1) average, O(n) worst per operation; O(n) space.
- **Prerequisites:** none. **Related:** lru-cache, trie.
- Open addressing is mentioned in content, not built.

### 5.10 LRU cache

- **Settings:** capacity (2–6, default 3), operation sequence (text), default
  `put 1, put 2, get 1, put 3, get 2, put 4, get 1, get 3, get 4`.
- **Stage:** Linked stage with the bucket view on: a doubly linked list (most recently
  used at the head) and a hash map whose entries point at list nodes.
- **Chapters:** one per operation.
- **Shows:** a hit moves the node to the head (unlink, relink); a miss on a full cache
  evicts the tail node and its map entry; captions name the O(1) reason for each move.
- **Complexity:** O(1) per operation, O(capacity) space.
- **Prerequisites:** hash-table, linked-list. **Related:** linked-list.

## 6. Content

Same six sections and frontmatter as v1. For patterns:

- **Intuition** names the technique first and introduces the example problem as the
  vehicle for it.
- **When to use / not** lists the signals that a problem fits the pattern.
- **Pitfalls & interview tips** lists 2–3 other example problems by name, as text.

## 7. Architecture changes

- `Family` and `StageKind` unions, content schema, `Catalog.tsx` `FAMILIES`, home page
  family tiles and i18n labels extended to the lists in §2.2 and §4.
- Home page: one tile per family, each with a poster algorithm from that family.
- New stage components `TableStage`, `StringStage`, `LinkedStage`, `BucketStage` under
  `src/player/scene/stages/`, each with a snapshot/static type in `engine/types.ts`
  and, where useful, a model helper in `engine/` (like `arrayModel`, `treeModel`).
- Text-based operation sequences (trie, linked list, hash table, LRU) share one
  parser in `engine/inputs.ts`, with the same error-reporting as typed arrays.
- No-WebGL fallback and thumbnails work for every new stage.

## 8. Quality gates

Same as v1 §5, plus:

- Vitest invariants per new algorithm (e.g. DP cell = recurrence of its read cells;
  list stays acyclic except in fast & slow; hash table entries live in
  `hash % capacity`; LRU size ≤ capacity and order = recency).
- Every new stage gets fixed-seed Playwright stills for visual review, at quality
  `low` and `high`.

## 9. Build order

1. **Topological sort + trie.** No new stage: GraphStage directed edges, TreeStage
   n-ary layout, the new families wired through catalog/home/i18n.
2. **Table stage:** LCS, then knapsack.
3. **String stage:** KMP, then sliding window.
4. **Linked stage:** linked list, then fast & slow pointers.
5. **Bucket stage:** hash table.
6. **LRU cache:** Linked stage + bucket view.

## 10. Acceptance criteria (v1.1 done)

- [ ] All 10 new algorithms have a page with player, synced 5-language code, captions,
      chapters, settings, URL state and all six content sections.
- [ ] Table, String, Linked and Bucket stages render with v1 semantic states, labels,
      camera modes, reduced-motion, quality downgrade and no-WebGL fallback.
- [ ] GraphStage draws directed edges; TreeStage lays out n-ary trees; BST/AVL/heap and
      undirected graphs unchanged.
- [ ] Operation counters follow the §2.3 mapping.
- [ ] Catalog and home show all 11 families with filters, counts and thumbnails.
- [ ] Patterns name their technique as the title and run one fixed example problem.
- [ ] Vitest, snippet tests (incl. C++ in CI), Playwright smoke + stills, Biome all
      green.
