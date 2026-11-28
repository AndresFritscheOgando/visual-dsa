import { describe, expect, it } from "vitest";
import { getModule } from "../../src/algorithms/registry";
import { makeGrid } from "../../src/engine/grids";
import { defaultValues, type GridInput } from "../../src/engine/module";
import { CELL, type GridSnapshot } from "../../src/engine/types";

/** Reference BFS distance on a grid. */
function refDist(g: GridInput): number {
  const dist = new Int32Array(g.rows * g.cols).fill(-1);
  dist[g.start] = 0;
  const q = [g.start];
  for (let h = 0; h < q.length; h++) {
    const u = q[h];
    const r = Math.floor(u / g.cols);
    const c = u % g.cols;
    for (const [nr, nc] of [
      [r - 1, c],
      [r, c + 1],
      [r + 1, c],
      [r, c - 1],
    ]) {
      if (nr < 0 || nc < 0 || nr >= g.rows || nc >= g.cols) continue;
      const v = nr * g.cols + nc;
      if (g.walls[v] || dist[v] >= 0) continue;
      dist[v] = dist[u] + 1;
      q.push(v);
    }
  }
  return dist[g.goal];
}

const pathLen = (tr: ReturnType<NonNullable<ReturnType<typeof getModule>>["build"]>) => {
  const last = tr.steps[tr.steps.length - 1].state as GridSnapshot;
  let n = 0;
  for (const c of last.cells) if (c === CELL.path) n++;
  // start and goal keep their own codes; path length in steps = path cells + 1
  return n + 1;
};

describe("pathfinding agrees with a reference BFS", () => {
  for (const maze of ["maze", "random", "trap", "empty"]) {
    for (const seed of [1, 2, 3, 4]) {
      it(`${maze} seed ${seed}`, () => {
        const g = makeGrid("small", maze, seed);
        const expected = refDist(g);
        for (const slug of ["bfs", "dijkstra", "a-star"]) {
          const mod = getModule(slug)!;
          const tr = mod.build({
            ...defaultValues(mod.settings),
            space: "grid",
            maze,
            seed,
            size: "small",
          });
          if (expected < 0) expect(tr.result).toBe("Unreachable");
          else expect(pathLen(tr), slug).toBe(expected);
        }
        const dfs = getModule("dfs")!.build({
          ...defaultValues(getModule("dfs")!.settings),
          maze,
          seed,
          size: "small",
        });
        expect(dfs.result).toBe(expected < 0 ? "Unreachable" : "Path found");
      });
    }
  }

  it("A* expands no more cells than Dijkstra on the default maze", () => {
    const visits = (slug: string) => {
      const mod = getModule(slug)!;
      const tr = mod.build({ ...defaultValues(mod.settings), space: "grid", maze: "empty" });
      return tr.steps[tr.steps.length - 1].ops.visits;
    };
    expect(visits("a-star")).toBeLessThanOrEqual(visits("dijkstra"));
  });

  it("maze generator keeps start and goal open", () => {
    for (const seed of [1, 5, 9]) {
      const g = makeGrid("large", "maze", seed);
      expect(g.walls[g.start]).toBe(0);
      expect(g.walls[g.goal]).toBe(0);
      expect(refDist(g)).toBeGreaterThan(0);
    }
  });
});

describe("trees", () => {
  it("BST in-order output matches a set model", () => {
    const mod = getModule("bst")!;
    const tr = mod.build({
      ...defaultValues(mod.settings),
      preset: "custom",
      ops: "i 5, i 3, i 8, i 1, i 4, d 3, i 7, d 5, s 7",
    });
    expect(tr.result).toBe("In-order: 1 4 7 8");
  });
  it("AVL stays balanced on ascending input", () => {
    const mod = getModule("avl")!;
    const tr = mod.build({ ...defaultValues(mod.settings), preset: "ascending", size: 15 });
    expect(tr.result).toBe("Pre-order: 40 20 10 5 15 30 25 35 60 50 45 55 70 65 75");
  });
  it("AVL mix preset exercises all four rotation cases", () => {
    const mod = getModule("avl")!;
    const anchors = new Set(mod.build(defaultValues(mod.settings)).steps.map((s) => s.anchor));
    for (const a of ["rotate-right", "rotate-left", "rotate-lr", "rotate-rl"])
      expect(anchors.has(a), a).toBe(true);
  });
});
