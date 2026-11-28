import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  Color,
  type Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Mesh,
  Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ease } from "../../../engine/timeline";
import type { BucketSnapshot, BucketStatic, BucketTableSnap, Trace } from "../../../engine/types";
import { createGlowMaterial } from "../../glowMaterial";
import { currentStep, usePlayer, usePlayerStore } from "../../store";
import { SCENE_THEME, STATE_STYLE, stateColor } from "../../theme";
import { BoundsAcc, useStageFrame } from "../frame";

const FONT = "/fonts/geist-600.woff";
/** Buckets per column before a table wraps into another column. */
const COL_MAX = 16;
const ROW = 1.25;
const ENTRY_PITCH = 1.95;
const ENTRY_W = 1.7;
/** Depth of the layer behind (the old table while resizing). */
const BACK_Z = -5;

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

export function BucketStage({ trace }: { trace: Trace<BucketSnapshot, BucketStatic> }) {
  const store = usePlayerStore();
  const frame = useStageFrame();
  const theme = usePlayer((s) => s.theme);
  const labels = usePlayer((s) => s.labels);
  const idx = usePlayer((s) => currentStep(s.t));
  const st = trace.static;
  const dim = SCENE_THEME[theme].dim;
  const text = SCENE_THEME[theme].text;

  const base = useMemo(() => {
    const m = new Map<number, number>();
    let k = 0;
    for (const t of st.tables) {
      m.set(t.id, k);
      k += t.capacity;
    }
    return { of: m, total: k };
  }, [st]);
  const colPitch = 1.6 + Math.max(2, st.maxChain) * ENTRY_PITCH + 1.2;
  /** The old table steps back and to the left of the new one, far enough not to overlap. */
  const depthOffset = (d: number): [number, number, number] => {
    if (d <= 0) return [0, 0, 0];
    const widest = Math.max(...st.tables.map((x) => Math.ceil(x.capacity / COL_MAX)));
    return [-(colPitch * widest + 1.5), 0.8, BACK_Z];
  };
  const nE = st.maxEntries;

  /** Bucket position inside its table, before the depth offset. */
  const bucketLocal = (cap: number, bk: number): [number, number] => {
    const col = Math.floor(bk / COL_MAX);
    const row = bk % COL_MAX;
    const rows = Math.min(COL_MAX, cap);
    return [col * colPitch, ((rows - 1) / 2 - row) * ROW];
  };

  const material = useMemo(() => createGlowMaterial({ roughness: 0.38 }), []);
  const buckets = useMemo(() => {
    const g = new RoundedBoxGeometry(1.0, 1.0, 0.45, 3, 0.1);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(base.total), 1));
    const m = new InstancedMesh(g, material, base.total);
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(base.total * 3), 3);
    m.frustumCulled = false;
    return m;
  }, [base, material]);
  const entries = useMemo(() => {
    const g = new RoundedBoxGeometry(ENTRY_W, 1.0, 0.45, 3, 0.1);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(nE), 1));
    const m = new InstancedMesh(g, material, nE);
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(nE * 3), 3);
    m.frustumCulled = false;
    return m;
  }, [nE, material]);
  useEffect(
    () => () => {
      buckets.geometry.dispose();
      entries.geometry.dispose();
    },
    [buckets, entries],
  );

  const bucketLabelRefs = useRef<(Group | null)[]>([]);
  const entryLabelRefs = useRef<(Group | null)[]>([]);
  const chainRefs = useRef<(Mesh | null)[]>([]);
  const probeRef = useRef<Group>(null);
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
    const { obj, c, acc, facc } = tmp;
    acc.reset();
    facc.reset();

    const tabA = new Map(A.tables.map((x) => [x.id, x]));
    const tabB = new Map(B.tables.map((x) => [x.id, x]));
    /** Interpolated origin and visibility of a table. */
    const origin = (id: number): [number, number, number, number] | null => {
      const ta = tabA.get(id);
      const tb = tabB.get(id);
      const t0 = ta ?? tb;
      const t1 = tb ?? ta;
      if (!t0 || !t1) return null;
      const o0 = depthOffset(t0.depth);
      const o1 = depthOffset(t1.depth);
      const vis = (ta ? 1 - f : 0) + (tb ? f : 0);
      return [lerp(o0[0], o1[0], f), lerp(o0[1], o1[1], f), lerp(o0[2], o1[2], f), vis];
    };
    const front = B.tables.find((x) => x.depth === 0) ?? A.tables[0];
    /** Chain length per table/bucket in a snapshot (rails grow with the chain). */
    const chainLen = (s: BucketSnapshot) => {
      const m = new Map<string, number>();
      for (const e of s.entries) {
        const k = `${e.table}:${e.bucket}`;
        m.set(k, Math.max(m.get(k) ?? 0, e.slot + 1));
      }
      return m;
    };
    const lenA = chainLen(A);
    const lenB = chainLen(B);

    /* ---------- buckets ---------- */
    const bg = buckets.geometry.getAttribute("aGlow") as InstancedBufferAttribute;
    for (const tb of st.tables) {
      const o = origin(tb.id);
      const k0 = base.of.get(tb.id) ?? 0;
      const sa = tabA.get(tb.id);
      const sb = tabB.get(tb.id);
      for (let bk = 0; bk < tb.capacity; bk++) {
        const i = k0 + bk;
        const lab = bucketLabelRefs.current[i];
        const chain = chainRefs.current[i];
        if (!o || o[3] < 0.001) {
          obj.scale.setScalar(0.0001);
          obj.updateMatrix();
          buckets.setMatrixAt(i, obj.matrix);
          if (lab) lab.visible = false;
          if (chain) chain.visible = false;
          continue;
        }
        const [lx, ly] = bucketLocal(tb.capacity, bk);
        const stA = (sa ?? sb)!.states[bk];
        const stB = (sb ?? sa)!.states[bk];
        const ya = STATE_STYLE[stA];
        const yb = STATE_STYLE[stB];
        const x = o[0] + lx;
        const y = o[1] + ly;
        const z = o[2] + lerp(ya.lift, yb.lift, f);
        obj.position.set(x, y, z);
        obj.scale.setScalar(o[3] * lerp(ya.scale, yb.scale, f));
        obj.updateMatrix();
        buckets.setMatrixAt(i, obj.matrix);
        c.copy(stateColor(stA)).lerp(stateColor(stB), f);
        buckets.setColorAt(i, c);
        bg.setX(i, lerp(ya.glow, yb.glow, f));
        if (lab) {
          lab.visible = true;
          lab.position.set(x, y, z + 0.25);
          lab.scale.setScalar(o[3]);
        }
        if (chain) {
          // The rail the bucket's entries hang on, as long as its chain.
          const len = lerp(lenA.get(`${tb.id}:${bk}`) ?? 0, lenB.get(`${tb.id}:${bk}`) ?? 0, f);
          const w = len > 0.01 ? len * ENTRY_PITCH : 0;
          chain.visible = w > 0.01;
          chain.position.set(x + 0.5 + w / 2, y, z - 0.1);
          chain.scale.set(Math.max(0.001, w), 1, o[3]);
        }
        acc.add(x, y, z, 0.8);
        acc.add(x + 0.6 + st.maxChain * ENTRY_PITCH, y, z, 0.4);
        if (front && tb.id === front.id && steps[b].focus.includes(bk)) {
          facc.add(x, y, z, 1.4);
          facc.add(x + 1 + st.maxChain * ENTRY_PITCH, y, z, 0.8);
        }
      }
    }
    buckets.instanceMatrix.needsUpdate = true;
    if (buckets.instanceColor) buckets.instanceColor.needsUpdate = true;
    bg.needsUpdate = true;

    /* ---------- entries ---------- */
    const capOf = (id: number) => st.tables.find((x) => x.id === id)?.capacity ?? 1;
    const entryPos = (table: number, bk: number, slot: number): [number, number, number] => {
      const o = origin(table) ?? [0, 0, 0, 1];
      const [lx, ly] = bucketLocal(capOf(table), bk);
      return [o[0] + lx + 0.6 + ENTRY_W / 2 + slot * ENTRY_PITCH, o[1] + ly, o[2]];
    };
    const ea = new Map(A.entries.map((e) => [e.id, e]));
    const eb = new Map(B.entries.map((e) => [e.id, e]));
    const eg = entries.geometry.getAttribute("aGlow") as InstancedBufferAttribute;
    for (let id = 0; id < nE; id++) {
      const e0 = ea.get(id) ?? eb.get(id);
      const e1 = eb.get(id) ?? ea.get(id);
      const lab = entryLabelRefs.current[id];
      if (!e0 || !e1) {
        obj.scale.setScalar(0.0001);
        obj.updateMatrix();
        entries.setMatrixAt(id, obj.matrix);
        if (lab) lab.visible = false;
        continue;
      }
      const vis = (ea.has(id) ? 1 - f : 0) + (eb.has(id) ? f : 0);
      const p0 = entryPos(e0.table, e0.bucket, e0.slot);
      const p1 = entryPos(e1.table, e1.bucket, e1.slot);
      const jump = e0.table !== e1.table || e0.bucket !== e1.bucket ? Math.sin(f * Math.PI) * 2 : 0;
      const ya = STATE_STYLE[e0.state];
      const yb = STATE_STYLE[e1.state];
      const x = lerp(p0[0], p1[0], f);
      const y = lerp(p0[1], p1[1], f);
      const z = lerp(p0[2], p1[2], f) + lerp(ya.lift, yb.lift, f) + jump;
      obj.position.set(x, y, z);
      obj.scale.setScalar(Math.max(0.0001, vis * lerp(ya.scale, yb.scale, f)));
      obj.updateMatrix();
      entries.setMatrixAt(id, obj.matrix);
      c.copy(stateColor(e0.state)).lerp(stateColor(e1.state), f);
      entries.setColorAt(id, c);
      eg.setX(id, lerp(ya.glow, yb.glow, f));
      if (lab) {
        lab.visible = true;
        lab.position.set(x, y, z + 0.25);
        lab.scale.setScalar(Math.max(0.0001, vis));
      }
      acc.add(x, y, z, 1);
    }
    entries.instanceMatrix.needsUpdate = true;
    if (entries.instanceColor) entries.instanceColor.needsUpdate = true;
    eg.needsUpdate = true;

    /* ---------- probe: the key on its way to the bucket ---------- */
    const pr = probeRef.current;
    const station = (): [number, number, number] => {
      const cap = front?.capacity ?? 4;
      const [, top] = bucketLocal(cap, 0);
      return [0.6, top + 2.1, 0.6];
    };
    const probeAt = (p: BucketSnapshot["probe"]): [number, number, number] | null => {
      if (!p) return null;
      if (p.bucket === null) return station();
      if (p.slot < 0) {
        const o = origin(p.table) ?? [0, 0, 0, 1];
        const [lx, ly] = bucketLocal(capOf(p.table), p.bucket);
        return [o[0] + lx, o[1] + ly + 0.15, o[2] + 1.25];
      }
      const e = entryPos(p.table, p.bucket, p.slot);
      return [e[0], e[1] + 0.15, e[2] + 1.25];
    };
    if (pr) {
      const qa = probeAt(A.probe);
      const qb = probeAt(B.probe);
      const q0 = qa ?? qb;
      const q1 = qb ?? qa;
      if (q0 && q1) {
        pr.visible = true;
        pr.position.set(lerp(q0[0], q1[0], f), lerp(q0[1], q1[1], f), lerp(q0[2], q1[2], f));
        pr.scale.setScalar(Math.max(0.0001, (qa ? 1 - f : 0) + (qb ? f : 0)));
        acc.add(pr.position.x, pr.position.y, 0, 1);
      } else pr.visible = false;
    }
    const s0 = station();
    acc.add(s0[0], s0[1] + 1, 0, 0.6);

    acc.writeTo(frame.bounds);
    if (facc.empty) frame.focus.copy(frame.bounds);
    else facc.writeTo(frame.focus);
    frame.focus.getCenter(frame.focusPoint);
    frame.elevation = 0.24;
    frame.ready = true;
  });

  const cur = trace.steps[Math.min(trace.steps.length - 1, idx)].state;
  const lastSeen = useMemo(() => {
    const m = new Map<number, { key: string; value: string }>();
    for (const s of trace.steps) for (const e of s.state.entries) m.set(e.id, e);
    return m;
  }, [trace]);
  const curEntry = new Map(cur.entries.map((e) => [e.id, e]));
  const anyProbe = cur.probe ?? trace.steps.find((s) => s.state.probe)?.state.probe;
  const frontCap = (cur.tables.find((x: BucketTableSnap) => x.depth === 0) ?? cur.tables[0])
    ?.capacity;
  const [, top] = bucketLocal(frontCap ?? 4, 0);

  return (
    <group>
      <primitive object={buckets} />
      <primitive object={entries} />
      {st.tables.map((tb) =>
        Array.from({ length: tb.capacity }, (_, bk) => {
          const i = (base.of.get(tb.id) ?? 0) + bk;
          return (
            <group key={`b${i}`}>
              <group
                visible={false}
                ref={(r) => {
                  bucketLabelRefs.current[i] = r;
                }}
              >
                <Text
                  font={FONT}
                  fontSize={0.4}
                  color="#ffffff"
                  outlineWidth={0.03}
                  outlineColor="#05070c"
                  anchorX="center"
                  anchorY="middle"
                >
                  {String(bk)}
                </Text>
              </group>
              <mesh
                visible={false}
                ref={(r) => {
                  chainRefs.current[i] = r;
                }}
              >
                <boxGeometry args={[1, 0.06, 0.06]} />
                <meshStandardMaterial color={dim} roughness={0.6} />
              </mesh>
            </group>
          );
        }),
      )}
      {Array.from({ length: nE }, (_, id) => {
        const e = curEntry.get(id) ?? lastSeen.get(id);
        return (
          <group
            key={`e${id}`}
            visible={false}
            ref={(r) => {
              entryLabelRefs.current[id] = r;
            }}
          >
            <Text
              font={FONT}
              fontSize={0.36}
              color="#ffffff"
              outlineWidth={0.03}
              outlineColor="#05070c"
              anchorX="center"
              anchorY="middle"
              position={[0, labels ? 0.14 : 0, 0]}
            >
              {e?.key ?? ""}
            </Text>
            {labels && (
              <Text
                font={FONT}
                fontSize={0.28}
                color="#ffffff"
                outlineWidth={0.025}
                outlineColor="#05070c"
                anchorX="center"
                anchorY="middle"
                position={[0, -0.24, 0]}
              >
                {e ? `= ${e.value}` : ""}
              </Text>
            )}
          </group>
        );
      })}
      <group ref={probeRef} visible={false}>
        <mesh>
          <boxGeometry args={[ENTRY_W, 0.9, 0.35]} />
          <meshStandardMaterial
            color={STATE_STYLE.moving.color}
            emissive={STATE_STYLE.moving.color}
            emissiveIntensity={1.4}
            toneMapped={false}
          />
        </mesh>
        <Text
          font={FONT}
          fontSize={0.38}
          color="#05070c"
          anchorX="center"
          anchorY="middle"
          position={[0, 0, 0.2]}
        >
          {anyProbe?.key ?? ""}
        </Text>
      </group>
      <Text
        font={FONT}
        fontSize={0.36}
        color={text}
        anchorX="left"
        anchorY="middle"
        position={[1.8, top + 2.1, 0.6]}
      >
        {cur.hash ?? ""}
      </Text>
      <Text
        font={FONT}
        fontSize={0.3}
        color={dim}
        anchorX="center"
        anchorY="bottom"
        position={[0, top + 0.75, 0]}
      >
        buckets
      </Text>
    </group>
  );
}
