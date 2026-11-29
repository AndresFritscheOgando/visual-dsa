# Contributing to visual-dsa

Thanks for helping learners _see_ algorithms. The fastest way to contribute is to
add a new algorithm — the architecture makes that a single folder.

## Setup

```sh
pnpm install
pnpm dev            # http://localhost:4321
pnpm test           # trace generators, anchors, invariants
pnpm test:snippets  # runs every code snippet in Python / JS / Java / C++
pnpm build && pnpm test:e2e
```

## Add an algorithm — checklist

1. **Pick a stage.** Reuse one of the eight shared stages: `array`, `grid`,
   `graph` (also directed, with badges and an output strip), `tree` (binary or
   n-ary), `table` (dynamic programming), `string`, `linked` (with an optional
   bucket view) or `bucket` (`src/engine/types.ts` defines their snapshots; model
   helpers like `TableModel` and `LinkedModel` live in `src/engine/`). Only build
   custom visuals if a shared stage truly can't express the idea.
   - **Families** are listed in `FAMILIES` (`src/engine/module.ts`). A **pattern**
     (sliding window, fast & slow pointers…) is titled after the technique, sets
     `kind: "pattern"`, `family: "patterns"` and `example` (its one example problem).
   - Text operation sequences (`insert cat, search ca`) go through the shared
     `parseOpSequence` in `src/engine/inputs.ts`; put `parseReport` in the first
     caption so skipped entries are visible.
2. **Create the folder** `src/algorithms/<slug>/`:
   - `index.ts` — exports an `AlgorithmModule`: `meta` (title, family, summary,
     complexity, properties, prerequisites, related, order, optional `race`),
     `settings` (see `SettingDef` in `src/engine/module.ts`), `anchors`, `build`.
   - `trace.ts` — the trace generator. Use `TraceBuilder`; emit one step per
     meaningful operation with a caption, an anchor, op counters and focus ids.
     Group steps with `beginPhase`/`endPhase` (they become timeline chapters) and
     `push`/`pop` call-stack frames for recursion. Inputs must be capped and all
     randomness seeded (`createRng`).
   - `code/pseudo.txt`, `code/<slug>.py`, `code/<slug>.js`, `code/<Name>.java`,
     `code/<slug>.cpp` — tag lines with trailing `// @a:<anchor>` (or
     `# @a:<anchor>` in Python). Every anchor in `anchors` must appear in **every**
     file. Programs read stdin and print to stdout using the input format of their
     test-case file.
3. **Register it** in `src/algorithms/registry.ts` and map its slug to a case file
   in `tests/snippets/run.mjs` (add cases to `scripts/gen-cases.mjs` if it needs a
   new input format, then `node scripts/gen-cases.mjs`).
4. **Write the explanation** `src/content/algorithms/<slug>.mdx` with the standard
   sections: _Intuition → How it works → Complexity, and why → When to use it — and
   when not → Pitfalls & interview tips → Related_. Use
   `<a data-seek="phase:N">` / `<a data-seek="step:N">` to link to moments.
5. **Thumbnail and preview card**: `pnpm build && pnpm preview`, then
   `BASE_URL=http://localhost:4321 pnpm thumbnails <slug>` (the catalog clip and poster) and
   `BASE_URL=http://localhost:4321 pnpm og <slug>` (the 1200×630 link preview card in
   `public/og/`, which the launch tests require for every page). Run `pnpm og site` too, since
   the site card shows the algorithm count.
6. **Run the gates**: `pnpm lint && pnpm typecheck && pnpm test && pnpm test:snippets`.
   The unit suite automatically checks metadata, anchors in all five languages,
   determinism and (for sorting) the "done never moves" invariant; add your own
   invariants to `tests/unit/` (see `v11.test.ts`) and, if needed, settings to
   `EXTRA_VARIANTS` in `tests/unit/algorithms.test.ts` so every anchor is emitted.
   `pnpm test:e2e` also writes fixed-seed stills of each stage to `test-stills/`.

## Visual language

Use the shared states (`idle, active, moving, special, visited, frontier, done,
rejected`) — never invent per-algorithm colours. Each state already has a non-colour
cue for colour-blind learners. Graphics rules live in
`docs/specs/visual-dsa-v1.md` §4.1; the v1.1 stages and the operation-counting
rules for new kinds of work are in `docs/specs/visual-dsa-v1.1.md` §2.3 and §4.

## Licensing

By contributing you agree that code is released under MIT and explanatory content
under CC BY 4.0.
