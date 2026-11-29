# visual-dsa

**See algorithms think.** Live at **[visual-dsa-3d.vercel.app](https://visual-dsa-3d.vercel.app)**.

A free, open-source library of cinematic, interactive 3D
visualizations of data structures and algorithms, for CS students and anyone
preparing for technical interviews.

- 22 algorithms, data structures and patterns in 10 families: bubble, insertion, merge,
  quick and heap sort · binary search · BFS, DFS, Dijkstra and A* (grid mazes and graphs) ·
  topological sort · binary search trees, AVL rotations and tries · longest common
  subsequence and 0/1 knapsack · KMP · linked lists · hash tables and LRU caches ·
  the sliding window and fast & slow pointers patterns
- A timeline you can scrub **backwards**, step, step over a whole phase and jump by chapter
- Synced code in pseudocode, Python, JavaScript, Java and C++ — every snippet tested in CI
- Cinematic camera, call-stack panel, captions, recursion drawn as 3D layers
- Your own input: typed arrays, painted maze walls, pivots, heuristics, graph presets,
  strings and operation sequences (`insert cat, search ca`) — all encoded in a shareable URL
- Race algorithms side by side on a shared operation clock
- Progress tracking, light/dark themes, reduced-motion and no-WebGL fallbacks

## Stack

Astro (static) · one React Three Fiber island per page · drei · postprocessing ·
Zustand · Vitest · Playwright · Biome. Deployed as static files (Vercel).

## Develop

```sh
pnpm install
pnpm dev                 # http://localhost:4321
pnpm test                # unit: traces, anchors, invariants
pnpm test:snippets       # all code snippets against shared cases
pnpm build && pnpm test:e2e
pnpm lint && pnpm typecheck
```

Visual-validation switches: `?q=low` (no-post baseline), `?debug=nopost,nobloom,nodof`,
`?nowebgl=1` (fallback), `?cam=fixed|orbit|cinematic`, `?s=<step>`.

## How it works

Every algorithm is a pure **trace generator** that records each step (with a full
snapshot, caption, code anchor, op counters and call stack) into a step tree of
chapters. The scene is a pure function of a fractional timeline position, which is
what makes scrubbing backwards and racing on a shared clock possible. See
[`docs/specs/visual-dsa-v1.md`](docs/specs/visual-dsa-v1.md) for the full spec.

## Contributing

Adding an algorithm is one folder — see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Code: [MIT](LICENSE). Explanations: [CC BY 4.0](LICENSE-CONTENT.md).
