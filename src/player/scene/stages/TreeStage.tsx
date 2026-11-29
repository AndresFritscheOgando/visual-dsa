import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  Color,
  CylinderGeometry,
  type Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { ease } from "../../../engine/timeline";
import type { Trace, TreeNodeSnap, TreeSnapshot, TreeStatic } from "../../../engine/types";
import { createGlowMaterial } from "../../glowMaterial";
import { currentStep, usePlayer, usePlayerStore } from "../../store";
import { SCENE_THEME, STATE_STYLE, stateColor, stateHex } from "../../theme";
import { BoundsAcc, useStageFrame } from "../frame";

const FONT = "/fonts/geist-600.woff";
const R = 0.62;
const DX = 1.6;
const DY = 2.4;
const UP = new Vector3(0, 1, 0);

type Layout = Map<number, [number, number]>;
const DX_NARY = 1.9;

/** Children of a node in drawing order (binary: left, right; n-ary: by key). */
function kids(n: TreeNodeSnap): (number | null)[] {
  return n.children ?? [n.left, n.right];
}

/** n-ary layout: leaves on consecutive slots, each parent centred over its children. */
function naryLayout(s: TreeSnapshot): Layout {
  const byId = new Map(s.nodes.map((n) => [n.id, n]));
  const out: Layout = new Map();
  let leaf = 0;
  const visit = (id: number, d: number): number => {
    const n = byId.get(id);
    const ch = (n?.children ?? []).filter((c) => byId.has(c));
    let x: number;
    if (ch.length === 0) x = leaf++;
    else {
      const xs = ch.map((c) => visit(c, d + 1));
      x = (xs[0] + xs[xs.length - 1]) / 2;
    }
    out.set(id, [x, d]);
    return x;
  };
  if (s.root !== null) visit(s.root, 0);
  const shift = (leaf - 1) / 2;
  for (const [id, [x, d]] of out) out.set(id, [(x - shift) * DX_NARY, -d * DY]);
  return out;
}

/** In-order x, depth y. Pure function of the snapshot. */
function layout(s: TreeSnapshot): Layout {
  const byId = new Map(s.nodes.map((n) => [n.id, n]));
  const out: Layout = new Map();
  let i = 0;
  const visit = (id: number | null, d: number) => {
    if (id === null) return;
    const n = byId.get(id);
    if (!n) return;
    visit(n.left, d + 1);
    out.set(id, [i++, d]);
    visit(n.right, d + 1);
  };
  visit(s.root, 0);
  const shift = (i - 1) / 2;
  for (const [id, [x, d]] of out) out.set(id, [(x - shift) * DX, -d * DY]);
  return out;
}

export function TreeStage({ trace }: { trace: Trace<TreeSnapshot, TreeStatic> }) {
  const store = usePlayerStore();
  const frame = useStageFrame();
  const theme = usePlayer((s) => s.theme);
  const labels = usePlayer((s) => s.labels);
  const idx = usePlayer((s) => currentStep(s.t));
  const text = SCENE_THEME[theme].text;

  const nary = !!trace.static.nary;
  const layouts = useMemo(
    () => trace.steps.map((s) => (nary ? naryLayout(s.state) : layout(s.state))),
    [trace, nary],
  );
  const cap = useMemo(() => {
    let m = 1;
    for (const s of trace.steps) for (const n of s.state.nodes) m = Math.max(m, n.id + 1);
    return m;
  }, [trace]);

  const material = useMemo(() => createGlowMaterial(), []);
  const nodes = useMemo(() => {
    const g = new SphereGeometry(R, 32, 20);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(cap), 1));
    const m = new InstancedMesh(g, material, cap);
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    m.frustumCulled = false;
    return m;
  }, [cap, material]);
  const edges = useMemo(() => {
    const g = new CylinderGeometry(0.06, 0.06, 1, 8, 1);
    const m = new InstancedMesh(g, undefined, cap);
    m.frustumCulled = false;
    return m;
  }, [cap]);
  useEffect(() => {
    (edges.material as MeshStandardMaterial).dispose?.();
    edges.material = new MeshStandardMaterial({
      color: theme === "dark" ? "#4a5672" : "#8e99ad",
      roughness: 0.5,
    });
  }, [edges, theme]);
  useEffect(
    () => () => {
      nodes.geometry.dispose();
      edges.geometry.dispose();
    },
    [nodes, edges],
  );

  const labelRefs = useRef(new Map<number, Group>());
  const edgeLabelRefs = useRef(new Map<number, Group>());
  const probeRef = useRef<Group>(null);
  const probeMesh = useRef<Mesh>(null);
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

  useFrame(() => {
    const { t } = store.getState();
    const steps = trace.steps;
    const last = steps.length - 1;
    const a = Math.min(last, Math.max(0, Math.floor(t)));
    const b = Math.min(last, a + 1);
    const f = ease(t - a);
    const A = steps[a].state;
    const B = steps[b].state;
    const LA = layouts[a];
    const LB = layouts[b];
    const { obj, c, q, v, acc, facc } = tmp;
    acc.reset();
    facc.reset();
    const sa = new Map(A.nodes.map((n) => [n.id, n]));
    const sb = new Map(B.nodes.map((n) => [n.id, n]));
    const P = new Map<number, [number, number, number]>();
    const glow = nodes.geometry.getAttribute("aGlow") as InstancedBufferAttribute;
    for (let id = 0; id < cap; id++) {
      const na = sa.get(id);
      const nb = sb.get(id);
      const pa = LA.get(id);
      const pb = LB.get(id);
      if (!na && !nb) {
        obj.scale.setScalar(0.0001);
        obj.updateMatrix();
        nodes.setMatrixAt(id, obj.matrix);
        continue;
      }
      const from = pa ?? pb!;
      const to = pb ?? pa!;
      const vis = (na ? 1 - f : 0) + (nb ? f : 0);
      const x = from[0] + (to[0] - from[0]) * f;
      const y = from[1] + (to[1] - from[1]) * f;
      const stA = (na ?? nb)!.state;
      const stB = (nb ?? na)!.state;
      const ya = STATE_STYLE[stA];
      const yb = STATE_STYLE[stB];
      const z = (ya.lift + (yb.lift - ya.lift) * f) * 1.2;
      P.set(id, [x, y, z]);
      obj.position.set(x, y, z);
      obj.quaternion.identity();
      obj.scale.setScalar(Math.max(0.0001, vis * (ya.scale + (yb.scale - ya.scale) * f)));
      obj.updateMatrix();
      nodes.setMatrixAt(id, obj.matrix);
      c.copy(stateColor(stA, theme)).lerp(stateColor(stB, theme), f);
      nodes.setColorAt(id, c);
      glow.setX(id, ya.glow + (yb.glow - ya.glow) * f);
      acc.add(x, y, 0, 1.2);
      if (steps[b].focus.includes(id)) facc.add(x, y, 0, 2);
      const lab = labelRefs.current.get(id);
      if (lab) {
        lab.position.set(x, y, z);
        lab.scale.setScalar(Math.max(0.0001, vis));
      }
    }
    // Edges follow the structure of whichever snapshot is nearer.
    const S = f < 0.5 ? A : B;
    let k = 0;
    for (const n of S.nodes) {
      for (const child of kids(n)) {
        if (child === null) continue;
        const p1 = P.get(n.id);
        const p2 = P.get(child);
        if (!p1 || !p2) continue;
        v.set(p2[0] - p1[0], p2[1] - p1[1], 0);
        const len = v.length();
        if (len < 1e-3) continue;
        q.setFromUnitVectors(UP, v.normalize());
        obj.position.set((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, -0.1);
        obj.quaternion.copy(q);
        obj.scale.set(1, Math.max(0.01, len - R * 1.7), 1);
        obj.updateMatrix();
        edges.setMatrixAt(k++, obj.matrix);
      }
    }
    edges.count = k;
    if (nary) {
      // Edge letters sit beside the edge from each node's parent, fading with the node.
      for (const snapN of [A, B]) {
        for (const n of snapN.nodes) {
          for (const child of n.children ?? []) {
            const el = edgeLabelRefs.current.get(child);
            const p1 = P.get(n.id);
            const p2 = P.get(child);
            if (!el || !p1 || !p2) continue;
            el.position.set((p1[0] + p2[0]) / 2 - 0.34, (p1[1] + p2[1]) / 2 + 0.1, 0.25);
            const vis = (sa.has(child) ? 1 - f : 0) + (sb.has(child) ? f : 0);
            el.scale.setScalar(Math.max(0.0001, vis));
          }
        }
      }
    }
    edges.instanceMatrix.needsUpdate = true;
    nodes.instanceMatrix.needsUpdate = true;
    if (nodes.instanceColor) nodes.instanceColor.needsUpdate = true;
    glow.needsUpdate = true;

    // Probe: the value being carried through the tree.
    const pr = probeRef.current;
    if (pr) {
      const pA = A.probe;
      const pB = B.probe;
      const at = (p: TreeSnapshot["probe"], L: Layout): [number, number] | null => {
        if (!p) return null;
        if (p.at !== null) {
          const pos = L.get(p.at);
          if (pos) return [pos[0] - 1.25, pos[1] + 1.1];
        }
        const root = L.values().next().value as [number, number] | undefined;
        return root ? [root[0] - 2.2, root[1] + 1.4] : [0, 1.4];
      };
      const qa = at(pA, LA);
      const qb = at(pB, LB);
      const p0 = qa ?? qb;
      const p1 = qb ?? qa;
      if (p0 && p1) {
        pr.visible = true;
        pr.position.set(p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f, 0.8);
        pr.scale.setScalar(Math.max(0.0001, (pA ? 1 - f : 0) + (pB ? f : 0)));
        acc.add(pr.position.x, pr.position.y, 0, 1);
      } else pr.visible = false;
    }

    if (acc.empty) acc.add(0, 0, 0, 3);
    acc.writeTo(frame.bounds);
    if (facc.empty) frame.focus.copy(frame.bounds);
    else facc.writeTo(frame.focus);
    frame.focus.getCenter(frame.focusPoint);
    frame.elevation = 0.22;
    frame.ready = true;
  });

  const cur = trace.steps[Math.min(trace.steps.length - 1, idx)].state;
  const allIds = useMemo(() => {
    const s = new Set<number>();
    for (const st of trace.steps) for (const n of st.state.nodes) s.add(n.id);
    return [...s];
  }, [trace]);
  const curById = new Map(cur.nodes.map((n) => [n.id, n]));
  const anyProbe = trace.steps.find((s) => s.state.probe)?.state.probe;
  const probeVal = cur.probe?.label ?? cur.probe?.value ?? anyProbe?.label ?? anyProbe?.value;
  // Small notes (heights, prefixes) fade out on big trees; the structure still reads.
  const showNotes = labels && cur.nodes.length <= 40;
  const ringColor = theme === "dark" ? "#f3f6ff" : "#1b2233";

  return (
    <group>
      <primitive object={edges} />
      <primitive object={nodes} />
      {allIds.map((id) => {
        const n = curById.get(id);
        return (
          <group
            key={id}
            ref={(r) => {
              if (r) labelRefs.current.set(id, r);
              else labelRefs.current.delete(id);
            }}
          >
            <Text
              font={FONT}
              fontSize={0.42}
              color="#ffffff"
              outlineWidth={0.035}
              outlineColor="#05070c"
              anchorX="center"
              anchorY="middle"
              position={[0, 0, R * 1.25 + 0.05]}
            >
              {n ? (n.label ?? String(n.value)) : ""}
            </Text>
            {n?.end ? (
              <mesh rotation={[0, 0, 0]}>
                <torusGeometry args={[R * 1.22, 0.07, 10, 40]} />
                <meshStandardMaterial
                  color={ringColor}
                  emissive={ringColor}
                  emissiveIntensity={0.35}
                  roughness={0.4}
                />
              </mesh>
            ) : null}
            {showNotes && n?.note ? (
              <Text
                font={FONT}
                fontSize={0.3}
                color={text}
                anchorX="center"
                anchorY="top"
                position={[0, -R - 0.12, 0.2]}
              >
                {n.note}
              </Text>
            ) : null}
          </group>
        );
      })}
      {nary &&
        allIds.map((id) => {
          const n = curById.get(id);
          if (!n?.edge) return null;
          const hot = n.state !== "idle" && n.state !== "visited";
          return (
            <group
              key={`e${id}`}
              ref={(r) => {
                if (r) edgeLabelRefs.current.set(id, r);
                else edgeLabelRefs.current.delete(id);
              }}
            >
              <Text
                font={FONT}
                fontSize={0.44}
                color={hot ? stateHex(n.state, theme) : text}
                outlineWidth={0.03}
                outlineColor={theme === "dark" ? "#05070c" : "#e9edf4"}
                anchorX="center"
                anchorY="middle"
              >
                {n.edge}
              </Text>
            </group>
          );
        })}
      <group ref={probeRef} visible={false}>
        <mesh ref={probeMesh}>
          <sphereGeometry args={[0.48, 24, 16]} />
          <meshStandardMaterial
            color={stateHex("moving", theme)}
            emissive={stateHex("moving", theme)}
            emissiveIntensity={1.4}
            toneMapped
          />
        </mesh>
        <Text
          font={FONT}
          fontSize={0.36}
          color="#ffffff"
          outlineWidth={0.035}
          outlineColor="#05070c"
          anchorX="center"
          anchorY="middle"
          position={[0, 0, 0.62]}
        >
          {probeVal !== undefined ? String(probeVal) : ""}
        </Text>
      </group>
    </group>
  );
}
