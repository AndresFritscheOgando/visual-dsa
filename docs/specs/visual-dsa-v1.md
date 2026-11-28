# visual-dsa — v1 Build Spec

Status: approved (grilling session, 2026-11-28) · v1 implemented 2026-11-28
Working name: `visual-dsa` (final brand chosen before launch)

## 1. Product

A free, public, open-source web app that teaches data structures & algorithms through
cinematic, interactive 3D visualizations.

- **Audience:** CS students and interview preppers — can code, find DSA abstract.
- **Language:** English. All user-facing strings live outside components (i18n-ready).
- **Devices:** desktop-first; mobile viewable with reduced effects.
- **License:** code MIT, explanatory content CC BY 4.0. `CONTRIBUTING.md` with an
  "add an algorithm" checklist.
- **No ratings.** Catalog is browsed by factual metadata.

### 1.1 v1 catalog (12)

| Family      | Algorithms                                    | Stage                                 |
| ----------- | --------------------------------------------- | ------------------------------------- |
| Sorting     | bubble, insertion, merge, quick, heap         | ArrayStage (+TreeStage view for heap) |
| Searching   | binary search                                 | ArrayStage                            |
| Pathfinding | BFS, DFS, Dijkstra (grid or graph), A* (grid) | GridStage / GraphStage                |
| Trees       | BST insert/search/delete, AVL rotations       | TreeStage                             |

v1 ships 4 families; BFS/DFS/Dijkstra on graph presets belong to Pathfinding. A separate
Graphs family (graph algorithms that don't find a path) arrives in
[v1.1](./visual-dsa-v1.1.md).

Graph-stage variants reuse the same trace vocabulary; the 12 catalog entries are:
bubble-sort, insertion-sort, merge-sort, quick-sort, heap-sort, binary-search,
bfs, dfs, dijkstra, a-star, bst, avl. BFS/DFS/Dijkstra run on **grid or graph**
(a `space` setting); A* runs on the grid.

## 2. The player

### 2.1 Trace model (core decision)

- Each algorithm has a pure **trace generator**: `(input, options) => Trace`.
- A trace is a **step tree**: ordered micro-steps grouped into **phases**
  (`{ label, start, end, depth }`), e.g. "Partition [0..15], pivot = 7".
- Every micro-step carries: `kind`, an **anchor** (code-sync key), a **caption**,
  a full **snapshot** of stage state, operation-counter deltas (`compares`, `swaps`,
  `writes`, `visits`), and the current **call stack** (for recursive algorithms).
- Inputs are capped per algorithm so precomputing is cheap.

### 2.2 Timeline

- Playback position is a fractional step index `t` (e.g. 41.6).
- **Every visual is a pure function of `t`**: interpolate snapshot `floor(t)` → `ceil(t)`.
  No physics/springs/GSAP for algorithm motion → scrubbing backward works.
- Controls: play/pause, step, step back, **step over** (end of current phase),
  **prev/next chapter**, speed (0.25×–8×), scrubber with **chapter markers**.
- Keyboard: `Space` play/pause, `←/→` step, `Shift+→` step over, `[`/`]` chapter.
- Optional cinematic pacing: slower at phase starts.

### 2.3 Camera

- Modes: `fixed`, `orbit` (drei `OrbitControls`), `cinematic` (targets derived from
  the active region of the current step, damped follow).
- `prefers-reduced-motion` → cinematic disabled, no DOF.

### 2.4 Captions

- Subtitle-style caption under the scene from the current step; phase label shown
  above it. At high speed (≥ 4×) the phase summary is shown instead of micro captions.
- A scrollable step log (clickable → seek). Captions region is `aria-live="polite"`.

### 2.5 Code panel

- Tabs: **Pseudocode, Python, JavaScript, Java, C++** — all line-synced.
- Sync by **anchors**: code files tag lines with `@a:<anchor>` comments, stripped for
  display. One anchor may highlight several lines.
- Copy button. **Call stack panel** for recursive algorithms (merge, quick, DFS, BST).

### 2.6 Visual language

> Superseded in part by [stage-look.md](./stage-look.md): per-theme state colours, satin
> elements, studio cove backdrop, family tint.

Shared semantic states across every stage, each with color **and** a non-color cue:

| State                              | Cue                   |
| ---------------------------------- | --------------------- |
| idle                               | neutral               |
| active (comparing)                 | cyan + outline/raised |
| moving (swapping/writing)          | amber + lifted        |
| special (pivot, current, mid)      | magenta + marker      |
| visited                            | dimmed blue           |
| frontier                           | teal + pulse ring     |
| done (sorted/found/path)           | green + settled       |
| rejected (out of range, discarded) | grey + translucent    |

Style: dark "keynote" (deep background, soft lighting, restrained bloom). Light theme
toggle. Recursion uses **depth**: each recursion level's subarray is placed on its own
layer (merge sort split/merge tree, quicksort partitions).

### 2.7 Settings

- **Universal:** speed, camera mode, quality (low/medium/high), labels on/off, theme.
- **Per algorithm:** input size, input pattern (random, sorted, reversed, nearly sorted,
  few unique), seed, algorithm-specific options (e.g. quicksort pivot strategy, A*
  heuristic, graph preset/density, BST operation sequence).
- **Custom input:** typed arrays (`5,3,8,1`), grid wall painting with start/goal drag
  and maze presets (empty, random, recursive division, trap).
- All settings + seed encoded in the URL query string (shareable runs).

### 2.8 Comparison mode

- Race 2–4 algorithms on identical input in split viewports.
- **Shared operation clock:** each compare/swap/write/visit = 1 tick, so efficient
  algorithms finish first. Live counters per lane.
- Two race kinds: **sorting** and **grid pathfinding** (same maze).

### 2.9 Limits & fallbacks

- Per-algorithm size caps. Labels fade out past ~40 elements; camera zooms out.
- Auto-downgrade quality when FPS < 40 sustained.
- No WebGL → static thumbnail + full caption step-list (page still teaches).

### 2.10 Progress

- `localStorage`: **visited** on page open; **completed** when the timeline reaches
  the end at least once, or manual toggle. Catalog shows checkmarks + per-category counts.

## 3. Content

Each algorithm page (static HTML, SEO-friendly), sections in order:
Intuition → How it works → Complexity & why → When to use / not → Pitfalls & interview
tips → Related & prerequisites. Content may include "jump to this moment" links that
seek the player (`<a data-seek="phase:N">`).

Metadata (frontmatter, Zod-validated): `title, slug, family, stage, summary,
complexity {best, average, worst, space}, properties [stable, in-place, ...],
prerequisites [slugs], related [slugs], order`.

Catalog: search + filters (family, properties), prerequisite links, progress marks,
looping thumbnails (pre-rendered by a Playwright script), one live 3D hero on home.

## 4. Architecture

- **Astro** (static output) for layouts, home, catalog, algorithm pages, compare page.
- **One React island per page** (`client:only="react"`) for the player
  (R3F + drei + @react-three/postprocessing + Zustand).
- **Stages:** `ArrayStage`, `GridStage`, `GraphStage`, `TreeStage` with instanced
  meshes where element counts are large; drei `<Text>` labels; HTML overlay captions.
- **Algorithm folder:**

  ```
  src/algorithms/<slug>/
    index.ts       module: metadata (validated by schema), settings, anchors
    trace.ts       trace generator (source of truth)
    code/pseudo.txt code/<slug>.py code/<slug>.js code/<Name>.java code/<slug>.cpp
  src/content/algorithms/<slug>.mdx  explanation content
  ```
- **Graphs:** hand-authored presets + seeded force-directed generated graphs
  (deterministic layout).
- **Hosting:** Vercel static, preview deploys; Vercel Web Analytics.

## 4.1 Graphics contract

> Extended by [stage-look.md](./stage-look.md): cove replaces the grid floor, per-theme
> vignette/tone, contact shadows on medium/high.

Applies the relevant rules from the
[Three.js Awesome Graphics skills](https://github.com/scottstts/Threejs-Awesome-Graphics-Agent-Skills)
(camera-direction, procedural-animation, bloom, exposure-color-grading,
lighting-and-gi, temporal-stability, visual-validation). The photoreal-environment
skills (terrain, ocean, clouds, planets…) do not apply to this product.

- **Camera:** locked hero FOV (40°, ≈ 50 mm eq). Distances derived from subject bounds
  (fit-to-bounds), never guessed. Position `lerp`, orientation via look-target lerp;
  exactly **one** smoothing stage per mode, frame-rate independent
  (`1 - exp(-k·dt)`). Mode handoffs are a single interpolation, no stacked smoothers.
- **Motion:** semantic state animated from the timeline position; per-frame updates use
  `deltaSeconds` clamped to 0.1 s; terminal pose is exact at integer `t`; all randomness
  seeded.
- **Lighting:** one key direction (shared constant), cool low fill (hemisphere), rim
  light for silhouette separation; the active/emissive elements light their
  surroundings via a focus-following point light. No flat over-filled look.
- **Bloom:** HDR, threshold above every non-emissive surface (only `toneMapped=false`
  emissive states > 1.0 bloom), low strength, mipmap blur. Bloom is never the only
  visible form of a state.
- **Tone mapping:** exactly one owner — AgX. With post: `ToneMapping` effect last and
  renderer tone mapping off for the composer; without post: renderer `AgXToneMapping`.
- **AA / temporal:** MSAA on the composer (4×), no TAA; everything updated every frame.
- **Validation:** deterministic seeds; `?debug=nopost|nobloom|nodof` disables passes
  individually; quality `low` is the no-post baseline and must still read fully.
  Playwright captures fixed-seed stills for review.

## 5. Quality gates

- **Vitest:** every trace generator — final state correct, per-step invariants,
  determinism for equal seeds, anchor coverage (every emitted anchor exists in every
  language file).
- **Snippet tests:** every language snippet runs against shared JSON test cases
  (`tests/cases/<slug>.json`). Python, Node, Java, C++ (C++ skipped locally if no g++;
  required in CI).
- **Playwright:** smoke test per algorithm page (renders, plays, scrubs) + thumbnail
  script.
- **Biome** lint/format, TypeScript strict, GitHub Actions CI.

## 6. Build order

1. Vertical slice: quick-sort end-to-end.
2. Array family + sorting race.
3. Grid family + editor + pathfinding race.
4. GraphStage + TreeStage.
5. Catalog, thumbnails, home hero, progress, launch polish.

## 7. Deferred to v2

Graph editor, weighted grid cells, predict-the-step quizzes, voice/sound, accounts,
community features, translations.

## 8. Acceptance criteria (v1 done)

- [x] All 12 algorithms have a page with player, synced 5-language code, captions,
      chapters, settings, URL state, explanation content.
- [x] Scrub forward/backward, step, step-over, chapter jump, speed, keyboard shortcuts.
- [x] Camera modes fixed/orbit/cinematic; reduced-motion respected.
- [x] Recursion depth layers (merge, quick) and call stack panel.
- [x] Heap sort shows array + heap-tree view in sync. Binary search shows lo/mid/hi.
- [x] Typed array input; grid wall painting + start/goal drag + 4 maze presets.
- [x] Compare page: sorting race and pathfinding race on shared op clock.
- [x] Catalog: search, filters, prerequisites, progress marks, thumbnails.
- [x] Home page with live 3D hero.
- [x] Quality auto-downgrade; no-WebGL fallback.
- [x] Vitest, snippet tests, Playwright smoke, Biome, CI workflow all green locally
      (C++ in CI).
- [x] MIT + CC BY license files, CONTRIBUTING, README.
