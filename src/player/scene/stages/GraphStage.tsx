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
  Object3D,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { ease } from "../../../engine/timeline";
import type { GraphSnapshot, GraphStatic, Trace } from "../../../engine/types";
import { createGlowMaterial } from "../../glowMaterial";
import { currentStep, usePlayer, usePlayerStore } from "../../store";
import { SCENE_THEME, STATE_STYLE, stateColor, stateHex } from "../../theme";
import { BoundsAcc, useStageFrame } from "../frame";

const FONT = "/fonts/geist-600.woff";
const R = 0.55;
const UP = new Vector3(0, 1, 0);
const HEAD_LEN = 0.5;
/** Strip tiles (queue / output order) under directed graphs. */
const TILE = 1.25;
const STRIP_GAP = 1.6;

type StripPos = { row: number; i: number } | null;
/** Where node `id` sits in the queue (row 0) or the output (row 1) of a snapshot. */
function stripPos(s: GraphSnapshot, id: number): StripPos {
  const q = s.queue?.indexOf(id) ?? -1;
  if (q >= 0) return { row: 0, i: q };
  const o = s.output?.indexOf(id) ?? -1;
  if (o >= 0) return { row: 1, i: o };
  return null;
}

export function GraphStage({ trace }: { trace: Trace<GraphSnapshot, GraphStatic> }) {
  const store = usePlayerStore();
  const frame = useStageFrame();
  const theme = usePlayer((s) => s.theme);
  const labels = usePlayer((s) => s.labels);
  const idx = usePlayer((s) => currentStep(s.t));
  const st = trace.static;
  const nN = st.nodes.length;
  const nE = st.edges.length;
  const text = SCENE_THEME[theme].text;
  const dim = SCENE_THEME[theme].dim;

  const material = useMemo(() => createGlowMaterial(), []);
  const nodes = useMemo(() => {
    const g = new SphereGeometry(R, 32, 20);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(nN), 1));
    const m = new InstancedMesh(g, material, nN);
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(nN * 3), 3);
    m.frustumCulled = false;
    return m;
  }, [nN, material]);
  const edges = useMemo(() => {
    const g = new CylinderGeometry(1, 1, 1, 10, 1);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(Math.max(1, nE)), 1));
    const m = new InstancedMesh(g, material, Math.max(1, nE));
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(Math.max(1, nE) * 3), 3);
    m.frustumCulled = false;
    return m;
  }, [nE, material]);
  const directed = !!st.directed;
  const heads = useMemo(() => {
    if (!directed) return null;
    const g = new ConeGeometry(0.24, HEAD_LEN, 14, 1);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(Math.max(1, nE)), 1));
    const m = new InstancedMesh(g, material, Math.max(1, nE));
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(Math.max(1, nE) * 3), 3);
    m.frustumCulled = false;
    return m;
  }, [directed, nE, material]);
  const strips = directed && trace.steps.some((x) => x.state.output || x.state.queue);
  const minY = useMemo(() => Math.min(...st.nodes.map((n) => n.y)), [st]);
  const minX = useMemo(() => Math.min(...st.nodes.map((n) => n.x)), [st]);
  const stripY = (row: number) => minY - 2.6 - row * STRIP_GAP;
  const stripX = (i: number) => minX + 1.6 + i * TILE;
  const tileRefs = useRef<(Group | null)[]>([]);
  useEffect(
    () => () => {
      nodes.geometry.dispose();
      edges.geometry.dispose();
      heads?.geometry.dispose();
    },
    [nodes, edges, heads],
  );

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
  const idle = useMemo(() => new Color(theme === "dark" ? "#2a3347" : "#aab4c6"), [theme]);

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
    const ng = nodes.geometry.getAttribute("aGlow") as InstancedBufferAttribute;
    for (let i = 0; i < nN; i++) {
      const sa = STATE_STYLE[A.nodes[i].state];
      const sb = STATE_STYLE[B.nodes[i].state];
      const { x, y } = st.nodes[i];
      const lift = sa.lift + (sb.lift - sa.lift) * f;
      obj.position.set(x, y, lift * 1.5);
      obj.scale.setScalar(sa.scale + (sb.scale - sa.scale) * f);
      obj.quaternion.identity();
      obj.updateMatrix();
      nodes.setMatrixAt(i, obj.matrix);
      c.copy(stateColor(A.nodes[i].state, theme)).lerp(stateColor(B.nodes[i].state, theme), f);
      nodes.setColorAt(i, c);
      ng.setX(i, sa.glow + (sb.glow - sa.glow) * f);
      acc.add(x, y, 0, 1.4);
    }
    for (const id of steps[b].focus) {
      const n = st.nodes[id];
      if (n) facc.add(n.x, n.y, 0, 2.5);
    }
    const eg = edges.geometry.getAttribute("aGlow") as InstancedBufferAttribute;
    for (let e = 0; e < nE; e++) {
      const { u, v: w } = st.edges[e];
      const pu = st.nodes[u];
      const pw = st.nodes[w];
      const sa = A.edges[e];
      const sb = B.edges[e];
      const thick = (s: string) => (s === "idle" ? 0.06 : s === "rejected" ? 0.05 : 0.13);
      v.set(pw.x - pu.x, pw.y - pu.y, 0);
      const len = v.length();
      const dir = v.normalize();
      q.setFromUnitVectors(UP, dir);
      const th = thick(sa) + (thick(sb) - thick(sa)) * f;
      const ca = sa === "idle" ? idle : stateColor(sa, theme);
      const cb = sb === "idle" ? idle : stateColor(sb, theme);
      c.copy(ca).lerp(cb, f);
      const ga = sa === "idle" ? 0 : STATE_STYLE[sa].glow * 0.8;
      const gb = sb === "idle" ? 0 : STATE_STYLE[sb].glow * 0.8;
      if (heads) {
        // Shaft from the source surface to the arrowhead base; the head touches the target.
        const shaft = Math.max(0.01, len - R * 2 - HEAD_LEN);
        const mid = R + shaft / 2;
        obj.position.set(pu.x + dir.x * mid, pu.y + dir.y * mid, -0.05);
        obj.quaternion.copy(q);
        obj.scale.set(th, shaft, th);
        obj.updateMatrix();
        edges.setMatrixAt(e, obj.matrix);
        const hd = len - R - HEAD_LEN / 2;
        obj.position.set(pu.x + dir.x * hd, pu.y + dir.y * hd, -0.05);
        obj.scale.setScalar(0.75 + th * 2);
        obj.updateMatrix();
        heads.setMatrixAt(e, obj.matrix);
        heads.setColorAt(e, c);
        (heads.geometry.getAttribute("aGlow") as InstancedBufferAttribute).setX(
          e,
          ga + (gb - ga) * f,
        );
      } else {
        obj.position.set((pu.x + pw.x) / 2, (pu.y + pw.y) / 2, -0.05);
        obj.quaternion.copy(q);
        obj.scale.set(th, Math.max(0.01, len - R * 1.6), th);
        obj.updateMatrix();
        edges.setMatrixAt(e, obj.matrix);
      }
      edges.setColorAt(e, c);
      eg.setX(e, ga + (gb - ga) * f);
    }
    if (heads) {
      heads.instanceMatrix.needsUpdate = true;
      if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
      heads.geometry.getAttribute("aGlow").needsUpdate = true;
    }
    // Queue / order strips: a node's tile flies from the queue row to the output row.
    if (strips) {
      for (let i = 0; i < nN; i++) {
        const g = tileRefs.current[i];
        if (!g) continue;
        const pa = stripPos(A, i);
        const pb = stripPos(B, i);
        const p0 = pa ?? pb;
        const p1 = pb ?? pa;
        if (!p0 || !p1) {
          g.visible = false;
          continue;
        }
        g.visible = true;
        const x = stripX(p0.i) + (stripX(p1.i) - stripX(p0.i)) * f;
        const y = stripY(p0.row) + (stripY(p1.row) - stripY(p0.row)) * f;
        const arc = p0.row !== p1.row ? Math.sin(f * Math.PI) * 0.8 : 0;
        g.position.set(x, y, arc);
        g.scale.setScalar(Math.max(0.0001, (pa ? 1 - f : 0) + (pb ? f : 0)));
        acc.add(x, y, 0, 0.9);
      }
      acc.add(stripX(0) - 2.2, stripY(1), 0, 0.9);
    }
    nodes.instanceMatrix.needsUpdate = true;
    edges.instanceMatrix.needsUpdate = true;
    if (nodes.instanceColor) nodes.instanceColor.needsUpdate = true;
    if (edges.instanceColor) edges.instanceColor.needsUpdate = true;
    ng.needsUpdate = true;
    eg.needsUpdate = true;
    acc.writeTo(frame.bounds);
    if (facc.empty) frame.focus.copy(frame.bounds);
    else facc.writeTo(frame.focus);
    frame.focus.getCenter(frame.focusPoint);
    frame.elevation = 0.3;
    frame.ready = true;
  });

  const snap = trace.steps[Math.min(trace.steps.length - 1, idx)].state;
  return (
    <group>
      <primitive object={edges} />
      {heads && <primitive object={heads} />}
      <primitive object={nodes} />
      {snap.badges &&
        st.nodes.map((n) =>
          snap.badges?.[n.id] ? (
            <group key={`b${n.id}`} position={[n.x + R * 0.95, n.y + R * 0.95, R + 0.35]}>
              <mesh>
                <circleGeometry args={[0.27, 20]} />
                <meshBasicMaterial color={theme === "dark" ? "#121826" : "#ffffff"} />
              </mesh>
              <Text
                font={FONT}
                fontSize={0.3}
                color={snap.badges[n.id] === "0" ? stateHex("frontier", theme) : text}
                anchorX="center"
                anchorY="middle"
                position={[0, 0, 0.01]}
              >
                {snap.badges[n.id]}
              </Text>
            </group>
          ) : null,
        )}
      {strips && (
        <>
          {["queue", st.outputLabel ?? "order"].map((label, row) => (
            <Text
              key={label}
              font={FONT}
              fontSize={0.36}
              color={dim}
              anchorX="right"
              anchorY="middle"
              position={[stripX(0) - TILE * 0.7, stripY(row), 0]}
            >
              {label}
            </Text>
          ))}
          {st.nodes.map((n) => (
            <group
              key={`t${n.id}`}
              visible={false}
              ref={(r) => {
                tileRefs.current[n.id] = r;
              }}
            >
              <mesh>
                <boxGeometry args={[TILE * 0.88, 0.95, 0.3]} />
                <meshStandardMaterial
                  color={
                    snap.output?.includes(n.id)
                      ? stateHex("done", theme)
                      : stateHex("frontier", theme)
                  }
                  roughness={0.45}
                />
              </mesh>
              <Text
                font={FONT}
                fontSize={n.label.length > 3 ? 0.28 : 0.36}
                color={SCENE_THEME[theme].onState}
                anchorX="center"
                anchorY="middle"
                position={[0, 0, 0.17]}
              >
                {n.label}
              </Text>
            </group>
          ))}
        </>
      )}
      {st.nodes.map((n) => (
        <Text
          key={`l${n.id}`}
          font={FONT}
          fontSize={n.label.length > 2 ? 0.32 : 0.42}
          color="#ffffff"
          outlineWidth={0.035}
          outlineColor="#05070c"
          anchorX="center"
          anchorY="middle"
          position={[n.x, n.y, R * 1.25 + 0.4]}
        >
          {n.label}
        </Text>
      ))}
      {labels &&
        st.nodes.map((n) =>
          snap.nodes[n.id].note ? (
            <Text
              key={`d${n.id}`}
              font={FONT}
              fontSize={0.4}
              color={text}
              anchorX="center"
              anchorY="top"
              position={[n.x, n.y - R - 0.2, 0.3]}
            >
              {snap.nodes[n.id].note}
            </Text>
          ) : null,
        )}
      {labels &&
        st.weighted &&
        st.edges.map((e, i) => {
          const a = st.nodes[e.u];
          const b = st.nodes[e.v];
          return (
            <Text
              key={`w${i}`}
              font={FONT}
              fontSize={0.34}
              color={dim}
              anchorX="center"
              anchorY="middle"
              position={[(a.x + b.x) / 2, (a.y + b.y) / 2 + 0.32, 0.2]}
            >
              {String(e.w)}
            </Text>
          );
        })}
    </group>
  );
}
