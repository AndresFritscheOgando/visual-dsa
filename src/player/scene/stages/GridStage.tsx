import { Text } from "@react-three/drei";
import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, InstancedBufferAttribute, InstancedMesh, Object3D } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { GridInput } from "../../../engine/module";
import { ease } from "../../../engine/timeline";
import {
  CELL,
  type GridSnapshot,
  type GridStatic,
  type Trace,
  type VisualState,
} from "../../../engine/types";
import { createGlowMaterial } from "../../glowMaterial";
import { useGridEdit } from "../../gridEdit";
import { usePlayer, usePlayerStore } from "../../store";
import { SCENE_THEME, STATE_STYLE, stateColor } from "../../theme";
import { BoundsAcc, useStageFrame } from "../frame";

const FONT = "/fonts/geist-600.woff";
const PITCH = 1.0;
const TILE = 0.9;

/** Per-cell look: height (non-color cue), color and glow. */
interface CellLook {
  h: number;
  color: Color;
  glow: number;
}

function looks(theme: "dark" | "light"): Record<number, CellLook> {
  const st = (s: VisualState, h: number, g?: number): CellLook => ({
    h,
    color: stateColor(s),
    glow: g ?? STATE_STYLE[s].glow,
  });
  return {
    [CELL.empty]: { h: 0.08, color: new Color(theme === "dark" ? "#0e131d" : "#dfe5ee"), glow: 0 },
    [CELL.wall]: { h: 1.15, color: new Color(theme === "dark" ? "#5a6886" : "#6f7b91"), glow: 0 },
    [CELL.frontier]: st("frontier", 0.3, 0.9),
    [CELL.visited]: st("visited", 0.14, 0.25),
    [CELL.current]: st("special", 0.75),
    [CELL.path]: st("done", 0.45, 1.25),
    [CELL.start]: st("moving", 1.3, 1.3),
    [CELL.goal]: st("special", 1.3, 1.6),
  };
}

export function GridStage({ trace }: { trace: Trace<GridSnapshot, GridStatic> }) {
  const store = usePlayerStore();
  const frame = useStageFrame();
  const theme = usePlayer((s) => s.theme);
  const edit = useGridEdit();
  const { rows, cols } = trace.static;
  const n = rows * cols;
  const LOOK = useMemo(() => looks(theme), [theme]);

  const material = useMemo(() => createGlowMaterial({ roughness: 0.55 }), []);
  const mesh = useMemo(() => {
    const g = new RoundedBoxGeometry(1, 1, 1, 2, 0.06);
    g.translate(0, 0.5, 0);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(n), 1));
    const m = new InstancedMesh(g, material, n);
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
    m.frustumCulled = false;
    return m;
  }, [n, material]);
  useEffect(() => () => mesh.geometry.dispose(), [mesh]);

  // Editing draft (walls/start/goal) — rendered instead of the trace while editing.
  const draft = useRef<GridInput | null>(null);
  const drag = useRef<{ mode: "paint" | "erase" | "start" | "goal"; last: number } | null>(null);
  useEffect(() => {
    if (!edit.editing) {
      draft.current = null;
      return;
    }
    const cells = trace.steps[0].state.cells;
    const walls = new Uint8Array(n);
    cells.forEach((c, i) => {
      walls[i] = c === CELL.wall ? 1 : 0;
    });
    draft.current = { rows, cols, walls, start: trace.static.start, goal: trace.static.goal };
  }, [edit.editing, trace, n, rows, cols]);

  const x0 = -((cols - 1) * PITCH) / 2;
  const z0 = -((rows - 1) * PITCH) / 2;
  const pos = (i: number): [number, number] => [
    x0 + (i % cols) * PITCH,
    z0 + Math.floor(i / cols) * PITCH,
  ];

  const tmp = useMemo(
    () => ({ obj: new Object3D(), c: new Color(), acc: new BoundsAcc(), facc: new BoundsAcc() }),
    [],
  );
  const startRef = useRef<Object3D>(null);
  const goalRef = useRef<Object3D>(null);

  useFrame((r) => {
    const { t } = store.getState();
    const steps = trace.steps;
    const last = steps.length - 1;
    const a = Math.min(last, Math.max(0, Math.floor(t)));
    const b = Math.min(last, a + 1);
    const f = ease(t - a);
    const d = draft.current;
    const A = steps[a].state.cells;
    const B = steps[b].state.cells;
    const { obj, c, acc, facc } = tmp;
    const glow = mesh.geometry.getAttribute("aGlow") as InstancedBufferAttribute;
    const pulse = 0.5 + 0.5 * Math.sin(r.clock.elapsedTime * 4);
    acc.reset();
    facc.reset();
    const focus = steps[b].focus;
    for (let i = 0; i < n; i++) {
      let ca: number = A[i];
      let cb: number = B[i];
      if (d) {
        ca =
          i === d.start
            ? CELL.start
            : i === d.goal
              ? CELL.goal
              : d.walls[i]
                ? CELL.wall
                : CELL.empty;
        cb = ca;
      }
      const la = LOOK[ca];
      const lb = LOOK[cb];
      const h = la.h + (lb.h - la.h) * f;
      const [x, z] = pos(i);
      obj.position.set(x, 0, z);
      obj.scale.set(TILE, h, TILE);
      obj.updateMatrix();
      mesh.setMatrixAt(i, obj.matrix);
      c.copy(la.color).lerp(lb.color, f);
      mesh.setColorAt(i, c);
      // Frontier cells pulse (cosmetic; state is still readable when paused via height + color).
      const gl = la.glow + (lb.glow - la.glow) * f;
      glow.setX(i, cb === CELL.frontier ? gl * (0.75 + 0.35 * pulse) : gl);
    }
    acc.add(x0 - 0.5, 0, z0 - 0.5);
    acc.add(-x0 + 0.5, 1.4, -z0 + 0.5);
    for (const id of focus) {
      const [x, z] = pos(id);
      facc.add(x, 0, z, 1.2);
      facc.add(x, 1, z, 1.2);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    glow.needsUpdate = true;

    const s = d ? d.start : trace.static.start;
    const g = d ? d.goal : trace.static.goal;
    if (startRef.current) {
      const [x, z] = pos(s);
      startRef.current.position.set(x, 1.33, z);
    }
    if (goalRef.current) {
      const [x, z] = pos(g);
      goalRef.current.position.set(x, 1.33, z);
    }
    acc.writeTo(frame.bounds);
    if (facc.empty) frame.focus.copy(frame.bounds);
    else facc.writeTo(frame.focus);
    frame.focus.getCenter(frame.focusPoint);
    frame.elevation = 0.95;
    frame.ready = true;
  });

  /* ---------- wall painting ---------- */
  const applyCell = (i: number) => {
    const d = draft.current;
    const m = drag.current;
    if (!d || !m) return;
    if (m.mode === "start" && i !== d.goal) {
      d.start = i;
      d.walls[i] = 0;
    } else if (m.mode === "goal" && i !== d.start) {
      d.goal = i;
      d.walls[i] = 0;
    } else if ((m.mode === "paint" || m.mode === "erase") && i !== d.start && i !== d.goal) {
      d.walls[i] = m.mode === "paint" ? 1 : 0;
    }
  };
  /** Paint every cell on the line from the previous cell (fast strokes skip cells). */
  const apply = (i: number) => {
    const m = drag.current;
    if (!m) return;
    if (m.mode === "start" || m.mode === "goal" || m.last < 0) {
      applyCell(i);
    } else {
      let r0 = Math.floor(m.last / cols);
      let c0 = m.last % cols;
      const r1 = Math.floor(i / cols);
      const c1 = i % cols;
      const dr = Math.abs(r1 - r0);
      const dc = Math.abs(c1 - c0);
      const sr = r0 < r1 ? 1 : -1;
      const sc = c0 < c1 ? 1 : -1;
      let err = dc - dr;
      for (;;) {
        applyCell(r0 * cols + c0);
        if (r0 === r1 && c0 === c1) break;
        const e2 = 2 * err;
        if (e2 > -dr) {
          err -= dr;
          c0 += sc;
        }
        if (e2 < dc) {
          err += dc;
          r0 += sr;
        }
      }
    }
    m.last = i;
  };
  const onDown = (e: ThreeEvent<PointerEvent>) => {
    const d = draft.current;
    if (!edit.editing || !d || e.instanceId === undefined) return;
    e.stopPropagation();
    const i = e.instanceId;
    drag.current = {
      mode: i === d.start ? "start" : i === d.goal ? "goal" : d.walls[i] ? "erase" : "paint",
      last: -1,
    };
    apply(i);
  };
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (!drag.current || e.instanceId === undefined) return;
    e.stopPropagation();
    apply(e.instanceId);
  };
  const onUp = useRef(() => {});
  onUp.current = () => {
    if (!drag.current) return;
    drag.current = null;
    if (draft.current) edit.commit(draft.current);
  };
  // End strokes anywhere (R3F fires pointerleave per instance while dragging across cells).
  useEffect(() => {
    const up = () => onUp.current();
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  const dark = SCENE_THEME[theme].background;
  return (
    <group>
      <primitive object={mesh} onPointerDown={onDown} onPointerMove={onMove} />
      <group ref={startRef}>
        <Text
          font={FONT}
          fontSize={0.7}
          color={dark}
          anchorX="center"
          anchorY="middle"
          rotation={[-Math.PI / 2, 0, 0]}
        >
          S
        </Text>
      </group>
      <group ref={goalRef}>
        <Text
          font={FONT}
          fontSize={0.7}
          color={dark}
          anchorX="center"
          anchorY="middle"
          rotation={[-Math.PI / 2, 0, 0]}
        >
          G
        </Text>
      </group>
    </group>
  );
}
