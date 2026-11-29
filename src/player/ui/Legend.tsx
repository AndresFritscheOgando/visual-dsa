import { useMemo } from "react";
import {
  type AnyTrace,
  type ArraySnapshot,
  type BucketSnapshot,
  CELL,
  type GraphSnapshot,
  type GridSnapshot,
  type LinkedSnapshot,
  type StringSnapshot,
  type TableSnapshot,
  type TreeSnapshot,
  type VisualState,
} from "../../engine/types";
import { t as s } from "../../i18n/en";
import { usePlayer } from "../store";
import { STATE_LIST, STATE_STYLE, stateHex } from "../theme";

const CELL_STATE: Partial<Record<number, VisualState>> = {
  [CELL.frontier]: "frontier",
  [CELL.visited]: "visited",
  [CELL.current]: "special",
  [CELL.path]: "done",
  [CELL.start]: "moving",
  [CELL.goal]: "special",
};

/** What each color means on a grid board differs from the bar/tree stages. */
const GRID_LABELS: Partial<Record<VisualState, string>> = {
  moving: "start",
  special: "current / goal",
  done: "path",
};

/** States that actually appear in this run (sampled, plus the final step), in canonical order. */
export function usedStates(trace: AnyTrace): VisualState[] {
  const seen = new Set<VisualState>();
  const scan = (st: unknown) => {
    if (trace.stage === "array") {
      const a = st as ArraySnapshot;
      for (const it of a.items) seen.add(it.state);
      for (const m of a.markers) seen.add(m.state);
    } else if (trace.stage === "grid") {
      for (const c of (st as GridSnapshot).cells) {
        const v = CELL_STATE[c];
        if (v) seen.add(v);
      }
    } else if (trace.stage === "graph") {
      const g = st as GraphSnapshot;
      for (const n of g.nodes) seen.add(n.state);
      for (const e of g.edges) seen.add(e);
    } else if (trace.stage === "tree") {
      const tr = st as TreeSnapshot;
      for (const n of tr.nodes) seen.add(n.state);
      if (tr.probe) seen.add(tr.probe.state);
    } else if (trace.stage === "table") {
      const tb = st as TableSnapshot;
      for (const x of tb.states) seen.add(x);
      for (const x of tb.rowStates) seen.add(x);
      for (const x of tb.colStates) seen.add(x);
    } else if (trace.stage === "string") {
      const sg = st as StringSnapshot;
      for (const x of sg.text) seen.add(x);
      for (const x of sg.pattern?.states ?? []) seen.add(x);
      for (const w of sg.windows) if (w.right >= w.left) seen.add(w.state);
      for (const a of sg.aux) for (const x of a.states) seen.add(x);
    } else if (trace.stage === "linked") {
      const ln = st as LinkedSnapshot;
      for (const n of ln.nodes) seen.add(n.state);
      for (const p of ln.pointers) seen.add(p.state);
      for (const bk of ln.buckets ?? []) seen.add(bk.state);
    } else {
      const bu = st as BucketSnapshot;
      for (const t of bu.tables) for (const x of t.states) seen.add(x);
      for (const e of bu.entries) seen.add(e.state);
      if (bu.probe) seen.add(bu.probe.state);
    }
  };
  const n = trace.steps.length;
  const every = Math.max(1, Math.floor(n / 300));
  for (let i = 0; i < n; i += every) scan(trace.steps[i].state);
  if (n > 0) scan(trace.steps[n - 1].state);
  return STATE_LIST.filter((x) => seen.has(x));
}

export function Legend() {
  const trace = usePlayer((st) => st.trace);
  const states = useMemo(() => usedStates(trace), [trace]);
  const grid = trace.stage === "grid";
  const theme = usePlayer((st) => st.theme);
  return (
    <ul className="legend" aria-label={s.player.legend}>
      {states.map((st) => (
        <li key={st}>
          <i style={{ background: stateHex(st, theme) }} className={`cue-${st}`} />
          {(grid && GRID_LABELS[st]) || STATE_STYLE[st].label}
        </li>
      ))}
    </ul>
  );
}
