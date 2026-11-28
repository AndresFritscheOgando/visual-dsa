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
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ease } from "../../../engine/timeline";
import type { LinkedNodeSnap, LinkedSnapshot, LinkedStatic, Trace } from "../../../engine/types";
import { createGlowMaterial } from "../../glowMaterial";
import { currentStep, usePlayer, usePlayerStore } from "../../store";
import { SCENE_THEME, STATE_STYLE, stateColor } from "../../theme";
import { BoundsAcc, useStageFrame } from "../frame";

const FONT = "/fonts/geist-600.woff";
/** World units per node slot. */
const SX = 2.6;
const SY = 2.3;
const NODE_W = 1.45;
const NODE_H = 1.0;
const SEG = 10;
const POINTER_GAP = 0.78;
const BUCKET_GAP = 1.3;
const UP = new Vector3(0, 1, 0);

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

type V2 = [number, number];
type Kind = "next" | "prev" | "bucket";

export function LinkedStage({ trace }: { trace: Trace<LinkedSnapshot, LinkedStatic> }) {
  const store = usePlayerStore();
  const frame = useStageFrame();
  const theme = usePlayer((s) => s.theme);
  const labels = usePlayer((s) => s.labels);
  const idx = usePlayer((s) => currentStep(s.t));
  const st = trace.static;
  const text = SCENE_THEME[theme].text;
  const dim = SCENE_THEME[theme].dim;

  const maps = useMemo(
    () => trace.steps.map((s) => new Map(s.state.nodes.map((n) => [n.id, n]))),
    [trace],
  );
  const cap = useMemo(() => {
    let m = 1;
    for (const s of trace.steps) for (const n of s.state.nodes) m = Math.max(m, n.id + 1);
    return m;
  }, [trace]);
  const slots = st.bucketView ? (st.bucketSlots ?? 0) : 0;
  const minX = useMemo(() => {
    let m = 0;
    for (const s of trace.steps) for (const n of s.state.nodes) m = Math.min(m, n.x);
    return m;
  }, [trace]);
  const bucketX = (minX - 1.9) * SX;
  const bucketY = (k: number) => ((slots - 1) / 2 - k) * BUCKET_GAP;
  const perNode = st.doubly ? 2 : 1;
  const nArrows = cap * perNode + slots;

  const material = useMemo(() => createGlowMaterial({ roughness: 0.36 }), []);
  const nodes = useMemo(() => {
    const g = new RoundedBoxGeometry(NODE_W, NODE_H, 0.5, 3, 0.1);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(cap), 1));
    const m = new InstancedMesh(g, material, cap);
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    m.frustumCulled = false;
    return m;
  }, [cap, material]);
  const segs = useMemo(() => {
    const g = new CylinderGeometry(0.05, 0.05, 1, 6, 1);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(nArrows * SEG), 1));
    const m = new InstancedMesh(g, material, nArrows * SEG);
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(nArrows * SEG * 3), 3);
    m.frustumCulled = false;
    return m;
  }, [nArrows, material]);
  const heads = useMemo(() => {
    const g = new ConeGeometry(0.17, 0.4, 12, 1);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(nArrows), 1));
    const m = new InstancedMesh(g, material, nArrows);
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(nArrows * 3), 3);
    m.frustumCulled = false;
    return m;
  }, [nArrows, material]);
  const buckets = useMemo(() => {
    if (!slots) return null;
    const g = new RoundedBoxGeometry(1.5, 1.0, 0.4, 3, 0.1);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(slots), 1));
    const m = new InstancedMesh(g, material, slots);
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(slots * 3), 3);
    m.frustumCulled = false;
    return m;
  }, [slots, material]);
  const ground = useMemo(() => new MeshStandardMaterial({ color: "#8792ab", roughness: 0.6 }), []);
  useEffect(() => {
    ground.color.set(SCENE_THEME[theme].dim);
  }, [ground, theme]);
  useEffect(
    () => () => {
      nodes.geometry.dispose();
      segs.geometry.dispose();
      heads.geometry.dispose();
      buckets?.geometry.dispose();
    },
    [nodes, segs, heads, buckets],
  );

  const pointerLabels = useMemo(() => {
    const s = new Set<string>();
    for (const step of trace.steps) for (const p of step.state.pointers) s.add(p.label);
    return [...s];
  }, [trace]);
  const labelRefs = useRef<(Group | null)[]>([]);
  const nullRefs = useRef<(Group | null)[]>([]);
  const pointerRefs = useRef<(Group | null)[]>([]);
  const pointerNullRefs = useRef<(Group | null)[]>([]);
  const bucketLabelRefs = useRef<(Group | null)[]>([]);
  const tmp = useMemo(
    () => ({
      obj: new Object3D(),
      c: new Color(),
      q: new Quaternion(),
      v: new Vector3(),
      acc: new BoundsAcc(),
      facc: new BoundsAcc(),
      idle: new Color(),
    }),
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
    const MA = maps[a];
    const MB = maps[b];
    const { obj, c, q, v, acc, facc, idle } = tmp;
    idle.set(theme === "dark" ? "#55627f" : "#8a94a8");
    acc.reset();
    facc.reset();

    /* ---------- nodes ---------- */
    const P = new Map<number, [number, number, number]>();
    const ng = nodes.geometry.getAttribute("aGlow") as InstancedBufferAttribute;
    for (let id = 0; id < cap; id++) {
      const na = MA.get(id);
      const nb = MB.get(id);
      if (!na && !nb) {
        obj.scale.setScalar(0.0001);
        obj.updateMatrix();
        nodes.setMatrixAt(id, obj.matrix);
        const lab = labelRefs.current[id];
        if (lab) lab.scale.setScalar(0.0001);
        continue;
      }
      const p0 = (na ?? nb) as LinkedNodeSnap;
      const p1 = (nb ?? na) as LinkedNodeSnap;
      const vis = (na ? 1 - f : 0) + (nb ? f : 0);
      const dx = Math.abs(p1.x - p0.x);
      // Nodes that travel far swing forward so they pass in front of the others.
      const arc = dx > 1.2 ? Math.sin(f * Math.PI) * Math.min(2.4, 0.8 + dx * 0.3) : 0;
      const ya = STATE_STYLE[p0.state];
      const yb = STATE_STYLE[p1.state];
      const x = lerp(p0.x, p1.x, f) * SX;
      const y = lerp(p0.y, p1.y, f) * SY;
      const z = lerp(ya.lift, yb.lift, f) * 1.2 + arc;
      P.set(id, [x, y, z]);
      obj.position.set(x, y, z);
      obj.quaternion.identity();
      obj.scale.setScalar(Math.max(0.0001, vis * lerp(ya.scale, yb.scale, f)));
      obj.updateMatrix();
      nodes.setMatrixAt(id, obj.matrix);
      c.copy(stateColor(p0.state)).lerp(stateColor(p1.state), f);
      nodes.setColorAt(id, c);
      ng.setX(id, lerp(ya.glow, yb.glow, f));
      const lab = labelRefs.current[id];
      if (lab) {
        lab.position.set(x, y, z + 0.27);
        lab.scale.setScalar(Math.max(0.0001, vis));
      }
      acc.add(x, y, 0, 1.2);
      if (steps[b].focus.includes(id)) facc.add(x, y, 0, 2);
    }
    nodes.instanceMatrix.needsUpdate = true;
    if (nodes.instanceColor) nodes.instanceColor.needsUpdate = true;
    ng.needsUpdate = true;

    /* ---------- buckets ---------- */
    if (buckets) {
      const bg = buckets.geometry.getAttribute("aGlow") as InstancedBufferAttribute;
      for (let k = 0; k < slots; k++) {
        const ba = A.buckets?.[k];
        const bb = B.buckets?.[k];
        const sa = STATE_STYLE[ba?.state ?? "idle"];
        const sb = STATE_STYLE[bb?.state ?? "idle"];
        const fa = ba?.key != null ? 1 : 0.45;
        const fb = bb?.key != null ? 1 : 0.45;
        const bz = lerp(sa.lift, sb.lift, f);
        obj.position.set(bucketX, bucketY(k), bz);
        bucketLabelRefs.current[k]?.position.set(bucketX, bucketY(k), bz + 0.23);
        obj.quaternion.identity();
        obj.scale.setScalar(1);
        obj.updateMatrix();
        buckets.setMatrixAt(k, obj.matrix);
        c.copy(stateColor(ba?.state ?? "idle"))
          .lerp(stateColor(bb?.state ?? "idle"), f)
          .multiplyScalar(lerp(fa, fb, f));
        buckets.setColorAt(k, c);
        bg.setX(k, lerp(sa.glow, sb.glow, f));
        acc.add(bucketX, bucketY(k), 0, 1.2);
      }
      acc.add(bucketX, bucketY(0) + 1.4, 0, 0.6);
      buckets.instanceMatrix.needsUpdate = true;
      if (buckets.instanceColor) buckets.instanceColor.needsUpdate = true;
      bg.needsUpdate = true;
    }

    /* ---------- arrows ---------- */
    const sg = segs.geometry.getAttribute("aGlow") as InstancedBufferAttribute;
    const hg = heads.geometry.getAttribute("aGlow") as InstancedBufferAttribute;
    const hide = (slot: number) => {
      obj.scale.setScalar(0.0001);
      obj.updateMatrix();
      for (let s = 0; s < SEG; s++) segs.setMatrixAt(slot * SEG + s, obj.matrix);
      heads.setMatrixAt(slot, obj.matrix);
      const nr = nullRefs.current[slot];
      if (nr) nr.visible = false;
    };
    /** Arrow end for a target in a snapshot; null targets land on a ground stub. */
    const endFor = (src: V2, target: number | null | undefined, kind: Kind): V2 | null => {
      if (target === undefined) return null;
      if (target === null) return [src[0] + (kind === "prev" ? -1.05 : 1.05), src[1] - 1.55];
      const p = P.get(target);
      return p ? [p[0], p[1]] : null;
    };
    const draw = (
      slot: number,
      src: V2,
      ta: number | null | undefined,
      tb: number | null | undefined,
      kind: Kind,
      w: number,
      hot: boolean,
    ) => {
      const ea = endFor(src, ta, kind);
      const eb = endFor(src, tb, kind);
      const e0 = ea ?? eb;
      const e1 = eb ?? ea;
      if (!e0 || !e1 || w < 0.01) return hide(slot);
      const end: V2 = [lerp(e0[0], e1[0], f), lerp(e0[1], e1[1], f)];
      const toNull = (tb === null && f >= 0.5) || (ta === null && f < 0.5);
      v.set(end[0] - src[0], end[1] - src[1], 0);
      const len = Math.max(0.001, v.length());
      const dx = v.x / len;
      const dy = v.y / len;
      // Leave the source tile and stop at the target tile's edge.
      const out = kind === "bucket" ? 0.8 : Math.min(len * 0.3, 0.78);
      const inset = toNull ? 0.12 : Math.min(len * 0.3, 0.85);
      const p0: V2 = [src[0] + dx * out, src[1] + dy * out];
      const p2: V2 = [end[0] - dx * inset, end[1] - dy * inset];
      const bend = kind === "bucket" ? 0.12 : toNull ? 0.15 : 0.3;
      const seg = Math.hypot(p2[0] - p0[0], p2[1] - p0[1]);
      const p1: V2 = [(p0[0] + p2[0]) / 2 - dy * seg * bend, (p0[1] + p2[1]) / 2 + dx * seg * bend];
      const zz = kind === "next" ? 0.12 : kind === "prev" ? -0.05 : 0.05;
      const changing = ta !== tb;
      c.copy(changing ? stateColor("moving") : hot ? stateColor("active") : idle);
      const gl = changing ? STATE_STYLE.moving.glow : hot ? 0.9 : 0;
      let prev: V2 = p0;
      for (let s = 1; s <= SEG; s++) {
        const u = s / SEG;
        const cur: V2 = [
          (1 - u) * (1 - u) * p0[0] + 2 * (1 - u) * u * p1[0] + u * u * p2[0],
          (1 - u) * (1 - u) * p0[1] + 2 * (1 - u) * u * p1[1] + u * u * p2[1],
        ];
        v.set(cur[0] - prev[0], cur[1] - prev[1], 0);
        const l = v.length();
        q.setFromUnitVectors(UP, v.normalize());
        obj.position.set((cur[0] + prev[0]) / 2, (cur[1] + prev[1]) / 2, zz);
        obj.quaternion.copy(q);
        obj.scale.set(w, Math.max(0.001, l * (s === SEG ? 0.6 : 1.02)), w);
        obj.updateMatrix();
        segs.setMatrixAt(slot * SEG + s - 1, obj.matrix);
        segs.setColorAt(slot * SEG + s - 1, c);
        sg.setX(slot * SEG + s - 1, gl);
        if (s === SEG) {
          // Head along the curve's end tangent.
          v.set(p2[0] - p1[0], p2[1] - p1[1], 0).normalize();
          q.setFromUnitVectors(UP, v);
          obj.position.set(p2[0] - v.x * 0.2, p2[1] - v.y * 0.2, zz);
          obj.quaternion.copy(q);
          obj.scale.setScalar(Math.max(0.0001, w));
          obj.updateMatrix();
          heads.setMatrixAt(slot, obj.matrix);
          heads.setColorAt(slot, c);
          hg.setX(slot, gl);
        }
        prev = cur;
      }
      const nr = nullRefs.current[slot];
      if (nr) {
        nr.visible = toNull;
        nr.position.set(end[0], end[1] - 0.12, zz);
      }
      acc.add(end[0], end[1] - 0.4, 0, 0.6);
    };

    for (let id = 0; id < cap; id++) {
      const p = P.get(id);
      const na = MA.get(id);
      const nb = MB.get(id);
      const kinds: Kind[] = st.doubly ? ["next", "prev"] : ["next"];
      kinds.forEach((kind, ki) => {
        const slot = id * perNode + ki;
        if (!p) {
          hide(slot);
          return;
        }
        const w = (na ? 1 - f : 0) + (nb ? f : 0);
        const ta = na ? (kind === "next" ? na.next : na.prev) : undefined;
        const tb = nb ? (kind === "next" ? nb.next : nb.prev) : undefined;
        const hot = (nb ?? na)?.state === "active" || (nb ?? na)?.state === "moving";
        draw(slot, [p[0], p[1]], ta, tb, kind, w, hot);
      });
    }
    for (let k = 0; k < slots; k++) {
      const slot = cap * perNode + k;
      const ba = A.buckets?.[k];
      const bb = B.buckets?.[k];
      const ta = ba?.key != null ? ba.target : undefined;
      const tb = bb?.key != null ? bb.target : undefined;
      const w = (ta !== undefined ? 1 - f : 0) + (tb !== undefined ? f : 0);
      const hot = (bb ?? ba)?.state !== "idle";
      draw(slot, [bucketX, bucketY(k)], ta, tb, "bucket", w, hot);
    }
    segs.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    if (segs.instanceColor) segs.instanceColor.needsUpdate = true;
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
    sg.needsUpdate = true;
    hg.needsUpdate = true;

    /* ---------- pointer markers ---------- */
    const maxXOf = (s: LinkedSnapshot) => s.nodes.reduce((m, n) => Math.max(m, n.x), -1);
    const where = (s: LinkedSnapshot, label: string): [number, number, boolean] | null => {
      const p = s.pointers.find((x) => x.label === label);
      if (!p) return null;
      const same = s.pointers.filter(
        (x) => x.at === p.at && (x.at !== null || x.nullAt === p.nullAt),
      );
      const level = same.findIndex((x) => x.label === label);
      if (p.at === null) {
        const nx = (p.nullAt ?? maxXOf(s) + 1) * SX;
        return [nx, NODE_H / 2 + 0.55 + level * POINTER_GAP, true];
      }
      const pos = P.get(p.at);
      if (!pos) return null;
      return [pos[0], pos[1] + NODE_H / 2 + 0.55 + level * POINTER_GAP, false];
    };
    pointerLabels.forEach((label, i) => {
      const g = pointerRefs.current[i];
      const gn = pointerNullRefs.current[i];
      if (!g) return;
      const wa = where(A, label);
      const wb = where(B, label);
      const w0 = wa ?? wb;
      const w1 = wb ?? wa;
      if (!w0 || !w1) {
        g.visible = false;
        if (gn) gn.visible = false;
        return;
      }
      g.visible = true;
      const x = lerp(w0[0], w1[0], f);
      const y = lerp(w0[1], w1[1], f);
      g.position.set(x, y, 0.4);
      const vis = (wa ? 1 - f : 0) + (wb ? f : 0);
      g.scale.setScalar(Math.max(0.0001, vis));
      if (gn) {
        const isNull = f < 0.5 ? w0[2] : w1[2];
        gn.visible = isNull;
        gn.position.set(x, 0, 0);
        gn.scale.setScalar(Math.max(0.0001, vis));
      }
      acc.add(x, y + 0.6, 0, 0.5);
    });

    if (acc.empty) acc.add(0, 0, 0, 3);
    acc.writeTo(frame.bounds);
    if (facc.empty) frame.focus.copy(frame.bounds);
    else facc.writeTo(frame.focus);
    frame.focus.getCenter(frame.focusPoint);
    frame.elevation = 0.22;
    frame.ready = true;
  });

  const cur = trace.steps[Math.min(trace.steps.length - 1, idx)].state;
  const curMap = maps[Math.min(trace.steps.length - 1, idx)];
  const lastSeen = useMemo(() => {
    const m = new Map<number, LinkedNodeSnap>();
    for (const s of trace.steps) for (const n of s.state.nodes) if (!m.has(n.id)) m.set(n.id, n);
    return m;
  }, [trace]);
  const pointerColor = (label: string) => {
    for (const s of trace.steps) {
      const p = s.state.pointers.find((x) => x.label === label);
      if (p) return STATE_STYLE[p.state].color;
    }
    return text;
  };

  return (
    <group>
      <primitive object={segs} />
      <primitive object={heads} />
      <primitive object={nodes} />
      {buckets && <primitive object={buckets} />}
      {Array.from({ length: cap }, (_, id) => {
        const n = curMap.get(id) ?? lastSeen.get(id);
        return (
          <group
            key={`n${id}`}
            ref={(r) => {
              labelRefs.current[id] = r;
            }}
          >
            <Text
              font={FONT}
              fontSize={(n?.label.length ?? 0) > 3 ? 0.36 : 0.48}
              color="#ffffff"
              outlineWidth={0.035}
              outlineColor="#05070c"
              anchorX="center"
              anchorY="middle"
              position={[0, n?.note ? 0.12 : 0, 0]}
            >
              {n?.label ?? ""}
            </Text>
            {labels && n?.note ? (
              <Text
                font={FONT}
                fontSize={0.26}
                color="#ffffff"
                outlineWidth={0.025}
                outlineColor="#05070c"
                anchorX="center"
                anchorY="middle"
                position={[0, -0.27, 0]}
              >
                {n.note}
              </Text>
            ) : null}
          </group>
        );
      })}
      {Array.from({ length: nArrows }, (_, slot) => (
        <group
          key={`null${slot}`}
          visible={false}
          ref={(r) => {
            nullRefs.current[slot] = r;
          }}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]} material={ground}>
            <cylinderGeometry args={[0.26, 0.26, 0.05, 20]} />
          </mesh>
          <Text
            font={FONT}
            fontSize={0.26}
            color={text}
            anchorX="left"
            anchorY="middle"
            position={[0.36, 0, 0.05]}
          >
            null
          </Text>
        </group>
      ))}
      {slots > 0 && (
        <>
          <Text
            font={FONT}
            fontSize={0.34}
            color={dim}
            anchorX="center"
            anchorY="bottom"
            position={[bucketX, bucketY(0) + 0.8, 0.2]}
          >
            map
          </Text>
          {Array.from({ length: slots }, (_, k) => (
            <group
              key={`bk${k}`}
              ref={(r) => {
                bucketLabelRefs.current[k] = r;
              }}
            >
              <Text
                font={FONT}
                fontSize={0.42}
                color="#ffffff"
                outlineWidth={0.03}
                outlineColor="#05070c"
                anchorX="center"
                anchorY="middle"
              >
                {cur.buckets?.[k]?.key ?? ""}
              </Text>
            </group>
          ))}
        </>
      )}
      {pointerLabels.map((label, i) => (
        <group key={`p${label}`}>
          <group
            visible={false}
            ref={(r) => {
              pointerRefs.current[i] = r;
            }}
          >
            <mesh position={[0, -0.18, 0]} rotation={[0, 0, Math.PI]}>
              <coneGeometry args={[0.15, 0.3, 3]} />
              <meshBasicMaterial color={pointerColor(label)} toneMapped={false} />
            </mesh>
            <Text
              font={FONT}
              fontSize={0.34}
              color={pointerColor(label)}
              anchorX="center"
              anchorY="bottom"
              position={[0, 0.02, 0]}
            >
              {label}
            </Text>
          </group>
          <group
            visible={false}
            ref={(r) => {
              pointerNullRefs.current[i] = r;
            }}
          >
            <mesh rotation={[Math.PI / 2, 0, 0]} material={ground}>
              <cylinderGeometry args={[0.3, 0.3, 0.06, 24]} />
            </mesh>
            <Text
              font={FONT}
              fontSize={0.3}
              color={text}
              anchorX="center"
              anchorY="top"
              position={[0, -0.38, 0.05]}
            >
              null
            </Text>
          </group>
        </group>
      ))}
    </group>
  );
}
