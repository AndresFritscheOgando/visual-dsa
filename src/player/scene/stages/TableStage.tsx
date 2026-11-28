import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  type Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Mesh,
  type MeshStandardMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ease } from "../../../engine/timeline";
import type { TableSnapshot, TableStatic, Trace, VisualState } from "../../../engine/types";
import { createGlowMaterial } from "../../glowMaterial";
import { currentStep, usePlayer, usePlayerStore } from "../../store";
import { SCENE_THEME, STATE_STYLE, stateColor } from "../../theme";
import { BoundsAcc, useStageFrame } from "../frame";

const FONT = "/fonts/geist-600.woff";
/** Cell pitch and tile size (world units). */
const P = 1.2;
const TILE = 1.0;
const FLAT = 0.1;
const FILLED = 0.42;
const ARROWS = 3;
const UP = new Vector3(0, 1, 0);

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

export function TableStage({ trace }: { trace: Trace<TableSnapshot, TableStatic> }) {
  const store = usePlayerStore();
  const frame = useStageFrame();
  const theme = usePlayer((s) => s.theme);
  const labels = usePlayer((s) => s.labels);
  const idx = usePlayer((s) => currentStep(s.t));
  const st = trace.static;
  const { rows, cols } = st;
  const N = rows * cols;
  const text = SCENE_THEME[theme].text;
  const dim = SCENE_THEME[theme].dim;

  // Column c → x, row r → y (row 0 at the top), centred on the origin.
  const cx = (c: number) => (c - (cols - 1) / 2) * P;
  const ry = (r: number) => ((rows - 1) / 2 - r) * P;

  const material = useMemo(() => createGlowMaterial({ roughness: 0.38 }), []);
  const cells = useMemo(() => {
    const g = new RoundedBoxGeometry(1, 1, 1, 3, 0.08);
    g.translate(0, 0, 0.5);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(N), 1));
    const m = new InstancedMesh(g, material, N);
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(N * 3), 3);
    m.frustumCulled = false;
    return m;
  }, [N, material]);
  useEffect(() => () => cells.geometry.dispose(), [cells]);

  const final = trace.steps[trace.steps.length - 1].state;
  const cellLabelRefs = useRef<(Group | null)[]>([]);
  const arrowRefs = useRef<(Group | null)[]>([]);
  const tmp = useMemo(
    () => ({
      obj: new Object3D(),
      c: new Color(),
      q: new Quaternion(),
      v: new Vector3(),
      acc: new BoundsAcc(),
      facc: new BoundsAcc(),
    }),
    [],
  );
  const shaftGeo = useMemo(() => new CylinderGeometry(0.06, 0.06, 1, 8, 1), []);
  const headGeo = useMemo(() => new ConeGeometry(0.18, 0.36, 12, 1), []);
  useEffect(
    () => () => {
      shaftGeo.dispose();
      headGeo.dispose();
    },
    [shaftGeo, headGeo],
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
    const { obj, c, q, v, acc, facc } = tmp;
    acc.reset();
    facc.reset();
    const glow = cells.geometry.getAttribute("aGlow") as InstancedBufferAttribute;
    const focus = steps[b].focus;
    for (let i = 0; i < N; i++) {
      const r = Math.floor(i / cols);
      const col = i % cols;
      const sa = STATE_STYLE[A.states[i]];
      const sb = STATE_STYLE[B.states[i]];
      const fa = A.values[i] !== null ? 1 : 0;
      const fb = B.values[i] !== null ? 1 : 0;
      const filled = lerp(fa, fb, f);
      const x = cx(col);
      const y = ry(r);
      const z = lerp(sa.lift, sb.lift, f) * 1.4;
      const sc = lerp(sa.scale, sb.scale, f);
      obj.position.set(x, y, z);
      obj.quaternion.identity();
      obj.scale.set(TILE * sc, TILE * sc, lerp(FLAT, FILLED, filled));
      obj.updateMatrix();
      cells.setMatrixAt(i, obj.matrix);
      // Unfilled cells sit darker and flat; they light up as they are written.
      c.copy(stateColor(A.states[i]))
        .lerp(stateColor(B.states[i]), f)
        .multiplyScalar(0.5 + 0.5 * filled);
      cells.setColorAt(i, c);
      glow.setX(i, lerp(sa.glow, sb.glow, f));
      const lab = cellLabelRefs.current[i];
      if (lab) {
        lab.position.set(x, y, z + lerp(FLAT, FILLED, filled) + 0.02);
        lab.scale.setScalar(Math.max(0.0001, filled));
      }
      if (focus.includes(i)) facc.add(x, y, 0, 0.9);
    }
    cells.instanceMatrix.needsUpdate = true;
    if (cells.instanceColor) cells.instanceColor.needsUpdate = true;
    glow.needsUpdate = true;

    // Dependency arrows of the current step: the outgoing step's fade out, the next fade in.
    const groups: [TableSnapshot, number][] =
      a === b
        ? [
            [A, 1],
            [B, 0],
          ]
        : [
            [A, 1 - f],
            [B, f],
          ];
    groups.forEach(([S, w], gi) => {
      for (let k = 0; k < ARROWS; k++) {
        const g = arrowRefs.current[gi * ARROWS + k];
        if (!g) continue;
        const ar = S.arrows[k];
        if (!ar || w < 0.01) {
          g.visible = false;
          continue;
        }
        g.visible = true;
        const x1 = cx(ar.from % cols);
        const y1 = ry(Math.floor(ar.from / cols));
        const x2 = cx(ar.to % cols);
        const y2 = ry(Math.floor(ar.to / cols));
        v.set(x2 - x1, y2 - y1, 0);
        const len = v.length();
        const dir = v.normalize();
        q.setFromUnitVectors(UP, dir);
        const shaft = Math.max(0.05, len - 0.5);
        const shaftNode = g.children[0] as Mesh;
        const headNode = g.children[1] as Mesh;
        shaftNode.position.set(x1 + dir.x * (0.12 + shaft / 2), y1 + dir.y * (0.12 + shaft / 2), 0);
        shaftNode.quaternion.copy(q);
        shaftNode.scale.set(1, shaft, 1);
        headNode.position.set(x1 + dir.x * (0.12 + shaft), y1 + dir.y * (0.12 + shaft), 0);
        headNode.quaternion.copy(q);
        g.position.set(0, 0, 0.95);
        g.scale.set(1, 1, Math.max(0.0001, w));
        const mat = shaftNode.material as MeshStandardMaterial;
        mat.opacity = w;
        (headNode.material as MeshStandardMaterial).opacity = w;
      }
    });

    // Bounds: the table, its headers and the result strip.
    acc.add(cx(-1) - 1.2, ry(-1) + 1.4, 0, 0.6);
    acc.add(cx(cols - 1), ry(rows - 1) - 2.6, FILLED, 0.6);
    acc.writeTo(frame.bounds);
    if (facc.empty) frame.focus.copy(frame.bounds);
    else facc.writeTo(frame.focus);
    frame.focus.getCenter(frame.focusPoint);
    frame.elevation = 0.2;
    frame.ready = true;
  });

  const cur = trace.steps[Math.min(trace.steps.length - 1, idx)].state;
  const headerColor = (s: VisualState) => (s === "idle" ? text : STATE_STYLE[s].color);
  const arrowColor = (gi: number) => {
    const S = gi === 0 ? trace.steps[Math.max(0, idx - 1)].state : cur;
    return S.states.some((x) => x === "done") && S.arrows.length === 1
      ? STATE_STYLE.done.color
      : STATE_STYLE.active.color;
  };
  const resultY = ry(rows - 1) - 1.9;

  return (
    <group>
      <primitive object={cells} />
      {labels &&
        final.values.map((fv, i) => {
          const val = cur.values[i] ?? fv;
          return (
            <group
              key={`v${i}`}
              ref={(r) => {
                cellLabelRefs.current[i] = r;
              }}
            >
              <Text
                font={FONT}
                fontSize={0.46}
                color="#ffffff"
                outlineWidth={0.035}
                outlineColor="#05070c"
                anchorX="center"
                anchorY="middle"
              >
                {val === null ? "" : String(val)}
              </Text>
            </group>
          );
        })}
      {/* Column headers (top) and row headers (left). */}
      {st.colHeaders.map((h, col) => (
        <Text
          key={`c${col}`}
          font={FONT}
          fontSize={h.length > 2 ? 0.34 : 0.46}
          color={headerColor(cur.colStates[col])}
          anchorX="center"
          anchorY="middle"
          position={[cx(col), ry(-1), 0.3]}
        >
          {h}
        </Text>
      ))}
      {st.rowHeaders.map((h, r) => (
        <Text
          key={`r${r}`}
          font={FONT}
          fontSize={h.length > 2 ? 0.34 : 0.46}
          color={headerColor(cur.rowStates[r])}
          anchorX="center"
          anchorY="middle"
          position={[cx(-1) - (h.length > 2 ? 0.2 : 0), ry(r), 0.3]}
        >
          {h}
        </Text>
      ))}
      <Text
        font={FONT}
        fontSize={0.32}
        color={dim}
        anchorX="center"
        anchorY="bottom"
        position={[(cx(0) + cx(cols - 1)) / 2, ry(-1) + 0.5, 0.3]}
      >
        {st.colTitle}
      </Text>
      <Text
        font={FONT}
        fontSize={0.32}
        color={dim}
        anchorX="center"
        anchorY="middle"
        position={[cx(-1) - 0.2, ry(-1), 0.3]}
      >
        {st.rowTitle}
      </Text>
      {[0, 1].map((gi) =>
        Array.from({ length: ARROWS }, (_, k) => (
          <group
            key={`a${gi}-${k}`}
            visible={false}
            ref={(r) => {
              arrowRefs.current[gi * ARROWS + k] = r;
            }}
          >
            <mesh geometry={shaftGeo}>
              <meshStandardMaterial
                color={arrowColor(gi)}
                emissive={arrowColor(gi)}
                emissiveIntensity={1.3}
                transparent
                toneMapped={false}
              />
            </mesh>
            <mesh geometry={headGeo}>
              <meshStandardMaterial
                color={arrowColor(gi)}
                emissive={arrowColor(gi)}
                emissiveIntensity={1.3}
                transparent
                toneMapped={false}
              />
            </mesh>
          </group>
        )),
      )}
      {/* Result strip: the answer built during traceback. */}
      <Text
        font={FONT}
        fontSize={0.36}
        color={dim}
        anchorX="right"
        anchorY="middle"
        position={[cx(0) - 0.2, resultY, 0.3]}
      >
        {st.resultLabel}
      </Text>
      <ResultStrip tokens={cur.result} x0={cx(0) + 0.2} y={resultY} />
    </group>
  );
}

function ResultStrip({ tokens, x0, y }: { tokens: string[]; x0: number; y: number }) {
  let x = x0;
  return (
    <group>
      {tokens.map((tok, i) => {
        const w = Math.max(0.95, tok.length * 0.27 + 0.5);
        const at = x + w / 2;
        x += w + 0.15;
        return (
          <group key={`${i}-${tok}`} position={[at, y, 0]}>
            <mesh>
              <boxGeometry args={[w, 0.9, 0.3]} />
              <meshStandardMaterial
                color={STATE_STYLE.done.color}
                emissive={STATE_STYLE.done.color}
                emissiveIntensity={0.25}
                roughness={0.45}
              />
            </mesh>
            <Text
              font={FONT}
              fontSize={0.4}
              color="#05070c"
              anchorX="center"
              anchorY="middle"
              position={[0, 0, 0.17]}
            >
              {tok}
            </Text>
          </group>
        );
      })}
    </group>
  );
}
