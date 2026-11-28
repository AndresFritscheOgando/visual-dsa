import { GRAPH_PRESETS, graphNodeLabels } from "../../engine/graphs";
import { MAZES } from "../../engine/grids";
import type { SettingDef, SettingValues } from "../../engine/module";
import type { SearchSpace } from "../../engine/space";
import { pathTo } from "../../engine/space";

export function searchSettings({
  graph,
  extra = [],
}: {
  graph: boolean;
  extra?: SettingDef[];
}): SettingDef[] {
  const out: SettingDef[] = [];
  if (graph) {
    out.push({
      key: "space",
      label: "Run on",
      kind: "select",
      default: "grid",
      options: [
        { value: "grid", label: "Grid maze" },
        { value: "graph", label: "Graph" },
      ],
    });
  }
  const grid = graph ? { space: "grid" } : undefined;
  const nodeLabels = (v: SettingValues) => graphNodeLabels(String(v.preset), Number(v.nodes ?? 14));
  out.push(
    {
      key: "size",
      label: "Grid size",
      kind: "select",
      default: "medium",
      options: [
        { value: "small", label: "Small (21 × 13)" },
        { value: "medium", label: "Medium (31 × 19)" },
        { value: "large", label: "Large (45 × 27)" },
      ],
      when: grid,
    },
    { key: "maze", label: "Walls", kind: "select", default: "maze", options: MAZES, when: grid },
  );
  if (graph) {
    out.push(
      {
        key: "preset",
        label: "Graph",
        kind: "select",
        default: "city",
        options: GRAPH_PRESETS,
        when: { space: "graph" },
      },
      {
        key: "nodes",
        label: "Nodes",
        kind: "int",
        min: 5,
        max: 30,
        default: 14,
        when: { space: "graph", preset: "generated" },
      },
      {
        key: "src",
        label: "Start node",
        kind: "int",
        min: 0,
        max: 29,
        default: 0,
        choices: nodeLabels,
        when: { space: "graph" },
      },
      {
        key: "dst",
        label: "Goal node",
        kind: "int",
        min: 0,
        max: 29,
        // Clamped to the last node of the chosen graph.
        default: 29,
        choices: nodeLabels,
        distinctFrom: "src",
        when: { space: "graph" },
      },
    );
  }
  out.push({ key: "seed", label: "Seed", kind: "seed", default: 7 }, ...extra);
  return out;
}

/** Light the final path one node at a time (cinematic reveal). */
export function revealPath(
  sp: SearchSpace,
  parent: Int32Array,
  parentEdge: Int32Array,
  anchor: string,
  final: (steps: number) => string,
) {
  const path = pathTo(parent, sp.goal);
  sp.b.beginPhase("Trace the path");
  path.forEach((u, i) => {
    sp.setNode(u, "done");
    if (parentEdge[u] >= 0) sp.setEdge(parentEdge[u], "done");
    sp.b.emit(sp.snap(), {
      kind: "path",
      anchor,
      caption:
        i === path.length - 1
          ? final(path.length - 1)
          : `Follow parent links: ${sp.name(u)}${i === 0 ? " (start)" : ""}`,
      focus: [u],
    });
  });
  sp.b.endPhase();
  return path;
}
