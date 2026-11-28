import { describe, expect, it } from "vitest";
import { getModule } from "../../src/algorithms/registry";
import { clampChoices, coerceValues } from "../../src/engine/module";

const dijkstra = getModule("dijkstra")!;
const pick = (key: string) => {
  const d = dijkstra.settings.find((s) => s.key === key);
  if (d?.kind !== "int" || !d.choices) throw new Error(`no node picker for ${key}`);
  return d;
};

describe("graph node pickers", () => {
  it("lists the chosen preset's node labels", () => {
    expect(pick("src").choices?.({ space: "graph", preset: "city" })).toEqual(
      "ABCDEFGHIJ".split(""),
    );
    expect(pick("dst").choices?.({ space: "graph", preset: "generated", nodes: 7 })).toHaveLength(
      7,
    );
  });

  it("clamps the default goal to the last node of the graph", () => {
    const v = coerceValues(dijkstra.settings, {});
    expect(v.preset).toBe("city");
    expect(v.dst).toBe(9);
  });

  it("keeps start and goal distinct by moving the goal", () => {
    const v = clampChoices(dijkstra.settings, {
      ...coerceValues(dijkstra.settings, {}),
      src: 9,
      dst: 9,
    });
    expect(v.src).toBe(9);
    expect(v.dst).toBe(0);
  });

  it("re-clamps when switching to a smaller graph", () => {
    const v = clampChoices(dijkstra.settings, {
      ...coerceValues(dijkstra.settings, {}),
      preset: "generated",
      nodes: 5,
      dst: 9,
    });
    expect(v.dst).toBe(4);
  });
});
