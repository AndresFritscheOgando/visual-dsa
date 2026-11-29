import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  type Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Object3D,
  SphereGeometry,
} from "three";
import { ease } from "../../../engine/timeline";
import type { ArraySnapshot, ArrayStatic, Trace, VisualState } from "../../../engine/types";
import { bevelBox, createGlowMaterial } from "../../glowMaterial";
import { usePlayer, usePlayerStore } from "../../store";
import { SCENE_THEME, STATE_STYLE, stateColor, stateHex, type ThemeName } from "../../theme";
import { BoundsAcc, useStageFrame } from "../frame";

const FONT = "/fonts/geist-600.woff";
const BAR_MAX = 4.2;
const BAR_MIN = 0.35;
const LEVEL_GAP = BAR_MAX + 1.6;
const LEVEL_Z = -0.9;
const WIDTH = 0.78;
const TREE_LEVEL_H = 2.3;

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

export function ArrayStage({ trace }: { trace: Trace<ArraySnapshot, ArrayStatic> }) {
  const store = usePlayerStore();
  const frame = useStageFrame();
  const { n, maxValue, heapView } = trace.static;
  const labelsSetting = usePlayer((s) => s.labels);
  const theme = usePlayer((s) => s.theme);
  const showLabels = labelsSetting && n <= 40;
  const textColor = SCENE_THEME[theme].text;

  const slotX = (slot: number) => slot - (n - 1) / 2;
  const barH = (v: number) => BAR_MIN + (v / Math.max(1, maxValue)) * BAR_MAX;

  /* ---------- bars ---------- */
  const material = useMemo(() => createGlowMaterial(), []);
  const boxMaterial = useMemo(() => createGlowMaterial({ bevel: true }), []);
  const bars = useMemo(() => {
    const g = bevelBox(1, 1, 1, 4, [0, 0.5, 0]);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(n), 1));
    const m = new InstancedMesh(g, boxMaterial, n);
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
    m.frustumCulled = false;
    return m;
  }, [n, boxMaterial]);

  /* ---------- heap tree view ---------- */
  const depthCount = Math.floor(Math.log2(Math.max(1, n))) + 1;
  const treeBase = BAR_MAX + 3.4;
  const treeWidth = Math.max(n, 2 ** (depthCount - 1) * 1.15);
  const treePos = (slot: number): [number, number] => {
    const d = Math.floor(Math.log2(slot + 1));
    const idx = slot - (2 ** d - 1);
    const x = ((idx + 0.5) / 2 ** d - 0.5) * treeWidth;
    const y = treeBase + (depthCount - 1 - d) * TREE_LEVEL_H;
    return [x, y];
  };
  const nodes = useMemo(() => {
    if (!heapView) return null;
    const g = new SphereGeometry(0.42, 24, 16);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(n), 1));
    const m = new InstancedMesh(g, material, n);
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
    m.frustumCulled = false;
    return m;
  }, [heapView, n, material]);
  const edges = useMemo(() => {
    if (!heapView) return null;
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(new Float32Array(n * 6), 3));
    return new LineSegments(g, new LineBasicMaterial({ transparent: true, opacity: 0.35 }));
  }, [heapView, n]);
  const lastHeap = useRef(-1);

  useEffect(() => {
    if (edges) (edges.material as LineBasicMaterial).color.set(SCENE_THEME[theme].dim);
  }, [edges, theme]);

  useEffect(
    () => () => {
      bars.geometry.dispose();
      nodes?.geometry.dispose();
      edges?.geometry.dispose();
    },
    [bars, nodes, edges],
  );

  /* ---------- markers ---------- */
  const markerLabels = useMemo(() => {
    const set = new Set<string>();
    for (const s of trace.steps) for (const mk of s.state.markers) set.add(mk.label);
    return [...set];
  }, [trace]);
  const markerRefs = useRef<(Group | null)[]>([]);
  const labelRefs = useRef<(Object3D | null)[]>([]);
  const nodeLabelRefs = useRef<(Object3D | null)[]>([]);

  const tmp = useMemo(
    () => ({ obj: new Object3D(), c: new Color(), acc: new BoundsAcc(), facc: new BoundsAcc() }),
    [],
  );

  useFrame(() => {
    const { t } = store.getState();
    const steps = trace.steps;
    const last = steps.length - 1;
    const a = Math.min(last, Math.max(0, Math.floor(t)));
    const b = Math.min(last, a + 1);
    const f = ease(t - a);
    const A = steps[a].state;
    const B = steps[b].state;
    const focusIds = steps[b].focus;
    const { obj, c, acc, facc } = tmp;
    acc.reset();
    facc.reset();
    let maxLevel = 0;
    const glowAttr = bars.geometry.getAttribute("aGlow") as InstancedBufferAttribute;

    for (let id = 0; id < n; id++) {
      const ia = A.items[id];
      const ib = B.items[id];
      const sa = STATE_STYLE[ia.state];
      const sb = STATE_STYLE[ib.state];
      const xa = slotX(ia.slot);
      const xb = slotX(ib.slot);
      const x = lerp(xa, xb, f);
      const lvl = lerp(ia.level, ib.level, f);
      if (lvl > maxLevel) maxLevel = lvl;
      const arc =
        xa !== xb ? Math.sin(f * Math.PI) * Math.min(3, 0.9 + Math.abs(xb - xa) * 0.22) : 0;
      const y = -lvl * LEVEL_GAP + lerp(sa.lift, sb.lift, f) + arc * 0.3;
      const z = lvl * LEVEL_Z + arc;
      const h = barH(ia.value);
      const sc = lerp(sa.scale, sb.scale, f);
      obj.position.set(x, y, z);
      obj.scale.set(WIDTH * sc, h, WIDTH * sc);
      obj.updateMatrix();
      bars.setMatrixAt(id, obj.matrix);
      c.copy(stateColor(ia.state, theme)).lerp(stateColor(ib.state, theme), f);
      bars.setColorAt(id, c);
      glowAttr.setX(id, lerp(sa.glow, sb.glow, f));
      acc.add(x, y, z, 0.6);
      acc.add(x, y + h + 0.6, z, 0.6);
      if (focusIds.includes(id)) {
        facc.add(x, y, z, 0.6);
        facc.add(x, y + h + 0.6, z, 0.6);
      }
      const lab = labelRefs.current[id];
      if (lab) lab.position.set(x, y + h + 0.42, z + 0.42);
    }
    bars.instanceMatrix.needsUpdate = true;
    if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
    glowAttr.needsUpdate = true;

    // Heap tree view
    if (nodes && edges) {
      const hsA = A.heapSize ?? 0;
      const hsB = B.heapSize ?? 0;
      const nodeGlow = nodes.geometry.getAttribute("aGlow") as InstancedBufferAttribute;
      for (let id = 0; id < n; id++) {
        const ia = A.items[id];
        const ib = B.items[id];
        const visA = ia.slot < hsA ? 1 : 0;
        const visB = ib.slot < hsB ? 1 : 0;
        const vis = lerp(visA, visB, f);
        const [xa, ya] = treePos(ia.slot);
        const [xb, yb] = treePos(ib.slot);
        const x = lerp(xa, xb, f);
        const y = lerp(ya, yb, f);
        const s = vis * lerp(STATE_STYLE[ia.state].scale, STATE_STYLE[ib.state].scale, f);
        obj.position.set(x, y, 0);
        obj.scale.setScalar(Math.max(0.0001, s));
        obj.updateMatrix();
        nodes.setMatrixAt(id, obj.matrix);
        c.copy(stateColor(ia.state, theme)).lerp(stateColor(ib.state, theme), f);
        nodes.setColorAt(id, c);
        nodeGlow.setX(id, lerp(STATE_STYLE[ia.state].glow, STATE_STYLE[ib.state].glow, f));
        if (vis > 0) acc.add(x, y, 0, 0.8);
        const nl = nodeLabelRefs.current[id];
        if (nl) {
          nl.position.set(x, y, 0.62);
          nl.scale.setScalar(Math.max(0.0001, s));
        }
      }
      nodes.instanceMatrix.needsUpdate = true;
      if (nodes.instanceColor) nodes.instanceColor.needsUpdate = true;
      nodeGlow.needsUpdate = true;
      if (hsB !== lastHeap.current) {
        lastHeap.current = hsB;
        const pos = edges.geometry.getAttribute("position") as Float32BufferAttribute;
        let k = 0;
        for (let s = 1; s < hsB; s++) {
          const [px, py] = treePos((s - 1) >> 1);
          const [cx, cy] = treePos(s);
          pos.setXYZ(k++, px, py, -0.05);
          pos.setXYZ(k++, cx, cy, -0.05);
        }
        edges.geometry.setDrawRange(0, k);
        pos.needsUpdate = true;
      }
    }

    // Markers
    markerLabels.forEach((label, mi) => {
      const g = markerRefs.current[mi];
      if (!g) return;
      const ma = A.markers.find((m) => m.label === label);
      const mb = B.markers.find((m) => m.label === label);
      const pa = ma ?? mb;
      const pb = mb ?? ma;
      if (!pa || !pb) {
        g.visible = false;
        return;
      }
      g.visible = true;
      const la = pa.level ?? levelAt(A, pa.slot);
      const lb = pb.level ?? levelAt(B, pb.slot);
      const x = lerp(slotX(pa.slot), slotX(pb.slot), f);
      const lvl = lerp(la, lb, f);
      const fade = (ma ? 1 - f : 0) + (mb ? f : 0);
      g.position.set(x, -lvl * LEVEL_GAP - 0.55, lvl * LEVEL_Z + 0.5);
      g.scale.setScalar(Math.max(0.0001, fade));
      acc.add(x, -lvl * LEVEL_GAP - 1.6, 0, 0.5);
    });

    acc.writeTo(frame.bounds);
    if (facc.empty) frame.focus.copy(frame.bounds);
    else facc.writeTo(frame.focus);
    frame.focus.getCenter(frame.focusPoint);
    frame.elevation = 0.26;
    // Bars stand on the lowest recursion level; markers hang below it.
    frame.floorY = -maxLevel * LEVEL_GAP - 0.06;
    frame.ready = true;
  });

  return (
    <group>
      <primitive object={bars} />
      {nodes && <primitive object={nodes} />}
      {edges && <primitive object={edges} />}
      {showLabels &&
        trace.steps[0].state.items.map((it) => (
          <Text
            key={it.id}
            ref={(r) => {
              labelRefs.current[it.id] = r;
            }}
            font={FONT}
            fontSize={0.38}
            color={textColor}
            anchorX="center"
            anchorY="bottom"
          >
            {String(it.value)}
          </Text>
        ))}
      {heapView &&
        labelsSetting &&
        n <= 31 &&
        trace.steps[0].state.items.map((it) => (
          <Text
            key={`n${it.id}`}
            ref={(r) => {
              nodeLabelRefs.current[it.id] = r;
            }}
            font={FONT}
            fontSize={0.34}
            color="#ffffff"
            outlineWidth={0.03}
            outlineColor="#05070c"
            anchorX="center"
            anchorY="middle"
          >
            {String(it.value)}
          </Text>
        ))}
      {markerLabels.map((label, mi) => (
        <group
          key={label}
          ref={(r) => {
            markerRefs.current[mi] = r;
          }}
        >
          <mesh position={[0, 0.1, 0]} rotation={[0, 0, 0]}>
            <coneGeometry args={[0.16, 0.32, 3]} />
            <meshBasicMaterial color={markerColor(label, trace, theme)} toneMapped={false} />
          </mesh>
          <Text
            font={FONT}
            fontSize={0.36}
            color={markerColor(label, trace, theme)}
            anchorX="center"
            anchorY="top"
            position={[0, -0.12, 0]}
          >
            {label}
          </Text>
        </group>
      ))}
    </group>
  );
}

function levelAt(s: ArraySnapshot, slot: number): number {
  let lvl = 0;
  for (const it of s.items) if (it.slot === slot && it.level > lvl) lvl = it.level;
  return lvl;
}

function markerColor(
  label: string,
  trace: Trace<ArraySnapshot, ArrayStatic>,
  theme: ThemeName,
): string {
  for (const s of trace.steps) {
    const m = s.state.markers.find((x) => x.label === label);
    if (m) return stateHex(m.state as VisualState, theme);
  }
  return "#ffffff";
}
