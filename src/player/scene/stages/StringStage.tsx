import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  Color,
  type Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Mesh,
  Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ease } from "../../../engine/timeline";
import type { StringSnapshot, StringStatic, Trace, VisualState } from "../../../engine/types";
import { createGlowMaterial } from "../../glowMaterial";
import { currentStep, usePlayer, usePlayerStore } from "../../store";
import { SCENE_THEME, STATE_STYLE, stateColor } from "../../theme";
import { BoundsAcc, useStageFrame } from "../frame";

const FONT = "/fonts/geist-600.woff";
/** Column pitch and tile size. */
const PX = 1.15;
const TILE = 0.95;
const DEPTH = 0.36;
const PATTERN_Y = -1.55;
const MARKER_GAP = 0.82;

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

type Row = { kind: "text" | "pattern" | "aux"; aux?: number; i: number };

export function StringStage({ trace }: { trace: Trace<StringSnapshot, StringStatic> }) {
  const store = usePlayerStore();
  const frame = useStageFrame();
  const theme = usePlayer((s) => s.theme);
  const labels = usePlayer((s) => s.labels);
  const idx = usePlayer((s) => currentStep(s.t));
  const st = trace.static;
  const n = st.text.length;
  const m = st.pattern?.length ?? 0;
  const text = SCENE_THEME[theme].text;
  const dim = SCENE_THEME[theme].dim;

  const x0 = -((n - 1) / 2) * PX;
  const colX = (i: number) => x0 + i * PX;
  const auxTop = m ? PATTERN_Y - 2.2 : -1.95;
  const auxY = (k: number) => auxTop - k * 2.1 - 0.72;

  /** Every tile, in instance order: text, pattern, then each auxiliary row. */
  const rows = useMemo(() => {
    const out: Row[] = [];
    for (let i = 0; i < n; i++) out.push({ kind: "text", i });
    for (let i = 0; i < m; i++) out.push({ kind: "pattern", i });
    st.aux.forEach((a, k) => {
      for (let i = 0; i < a.cols.length; i++) out.push({ kind: "aux", aux: k, i });
    });
    return out;
  }, [n, m, st]);
  const N = rows.length;

  const material = useMemo(() => createGlowMaterial({ roughness: 0.38 }), []);
  const tiles = useMemo(() => {
    const g = new RoundedBoxGeometry(1, 1, 1, 3, 0.08);
    g.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(N), 1));
    const mesh = new InstancedMesh(g, material, N);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(N * 3), 3);
    mesh.frustumCulled = false;
    return mesh;
  }, [N, material]);
  const bar = useMemo(() => new BoxGeometry(1, 1, 1), []);
  useEffect(
    () => () => {
      tiles.geometry.dispose();
      bar.dispose();
    },
    [tiles, bar],
  );

  const labelRefs = useRef<(Group | null)[]>([]);
  const windowLabels = useMemo(() => {
    const s = new Set<string>();
    for (const step of trace.steps) for (const w of step.state.windows) s.add(w.label);
    return [...s];
  }, [trace]);
  const markerLabels = useMemo(() => {
    const s = new Set<string>();
    for (const step of trace.steps) for (const mk of step.state.markers) s.add(mk.label);
    return [...s];
  }, [trace]);
  const windowRefs = useRef<(Group | null)[]>([]);
  const markerRefs = useRef<(Group | null)[]>([]);
  const tmp = useMemo(
    () => ({ obj: new Object3D(), c: new Color(), acc: new BoundsAcc(), facc: new BoundsAcc() }),
    [],
  );

  const stateOf = (s: StringSnapshot, r: Row): VisualState => {
    if (r.kind === "text") return s.text[r.i];
    if (r.kind === "pattern") return s.pattern?.states[r.i] ?? "idle";
    return s.aux[r.aux ?? 0]?.states[r.i] ?? "idle";
  };
  const baseXY = (s: StringSnapshot, r: Row): [number, number] => {
    if (r.kind === "text") return [colX(r.i), 0];
    if (r.kind === "pattern") return [colX(r.i + (s.pattern?.offset ?? 0)), PATTERN_Y];
    return [colX(r.i), auxY(r.aux ?? 0)];
  };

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
    const glow = tiles.geometry.getAttribute("aGlow") as InstancedBufferAttribute;
    rows.forEach((r, k) => {
      const sA = stateOf(A, r);
      const sB = stateOf(B, r);
      const ya = STATE_STYLE[sA];
      const yb = STATE_STYLE[sB];
      const [xa, y] = baseXY(A, r);
      const [xb] = baseXY(B, r);
      // The pattern slides; a long jump arcs forward so it reads as a jump, not a glide.
      const jump = Math.abs(xb - xa) > PX * 1.5 ? Math.sin(f * Math.PI) * 0.9 : 0;
      const x = lerp(xa, xb, f);
      const z = lerp(ya.lift, yb.lift, f) * 1.3 + jump;
      const sc = lerp(ya.scale, yb.scale, f);
      obj.position.set(x, y + jump * 0.4, z);
      obj.scale.set(TILE * sc, TILE * sc, DEPTH);
      obj.updateMatrix();
      tiles.setMatrixAt(k, obj.matrix);
      c.copy(stateColor(sA)).lerp(stateColor(sB), f);
      tiles.setColorAt(k, c);
      glow.setX(k, lerp(ya.glow, yb.glow, f));
      const lab = labelRefs.current[k];
      if (lab) lab.position.set(x, y + jump * 0.4, z + DEPTH / 2 + 0.02);
      acc.add(x, y, 0, 0.8);
    });
    for (const id of steps[b].focus) facc.add(colX(id), 0, 0, 1.2);
    tiles.instanceMatrix.needsUpdate = true;
    if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true;
    glow.needsUpdate = true;

    // Window brackets: an outline around text[left..right]; right < left hides it.
    windowLabels.forEach((label, wi) => {
      const g = windowRefs.current[wi];
      if (!g) return;
      const wa = A.windows.find((w) => w.label === label);
      const wb = B.windows.find((w) => w.label === label);
      const visA = wa && wa.right >= wa.left ? 1 : 0;
      const visB = wb && wb.right >= wb.left ? 1 : 0;
      const p0 = visA ? wa : visB ? wb : undefined;
      const p1 = visB ? wb : p0;
      const vis = lerp(visA, visB, f);
      if (!p0 || !p1 || vis < 0.01) {
        g.visible = false;
        return;
      }
      g.visible = true;
      const pad = 0.12 + wi * 0.16;
      const l = lerp(colX(p0.left), colX(p1.left), f) - TILE / 2 - pad;
      const r = lerp(colX(p0.right), colX(p1.right), f) + TILE / 2 + pad;
      const h = TILE + pad * 2;
      const th = 0.07;
      const [top, bottom, lft, rgt] = g.children as Mesh[];
      top.position.set((l + r) / 2, h / 2, 0);
      top.scale.set(r - l, th, th);
      bottom.position.set((l + r) / 2, -h / 2, 0);
      bottom.scale.set(r - l, th, th);
      lft.position.set(l, 0, 0);
      lft.scale.set(th, h, th);
      rgt.position.set(r, 0, 0);
      rgt.scale.set(th, h, th);
      const tag = g.children[4] as Group;
      tag.position.set(r - 0.05, -h / 2 - 0.08, 0.05);
      g.position.set(0, 0, DEPTH / 2 + 0.05);
      g.scale.set(1, 1, Math.max(0.0001, vis));
    });

    // Markers: text markers float above the text, pattern markers below the pattern.
    const stackOf = (s: StringSnapshot, label: string) => {
      const mk = s.markers.find((x) => x.label === label);
      if (!mk) return null;
      const same = s.markers.filter((x) => x.row === mk.row && x.index === mk.index);
      return { mk, level: same.findIndex((x) => x.label === label) };
    };
    const offsetOf = (s: StringSnapshot) => s.pattern?.offset ?? 0;
    markerLabels.forEach((label, mi) => {
      const g = markerRefs.current[mi];
      if (!g) return;
      const pa = stackOf(A, label);
      const pb = stackOf(B, label);
      const p0 = pa ?? pb;
      const p1 = pb ?? pa;
      if (!p0 || !p1) {
        g.visible = false;
        return;
      }
      g.visible = true;
      const pos = (p: NonNullable<typeof p0>, s: StringSnapshot): [number, number] =>
        p.mk.row === "text"
          ? [colX(p.mk.index), TILE / 2 + 0.34 + p.level * MARKER_GAP]
          : [colX(p.mk.index + offsetOf(s)), PATTERN_Y - TILE / 2 - 0.34 - p.level * MARKER_GAP];
      const [xa, ya] = pos(p0, pa ? A : B);
      const [xb, yb] = pos(p1, pb ? B : A);
      g.position.set(lerp(xa, xb, f), lerp(ya, yb, f), 0.3);
      // Above the text the cone points down with the name on top; under the pattern, the reverse.
      const above = p1.mk.row === "text";
      const cone = g.children[0] as Mesh;
      cone.rotation.z = above ? Math.PI : 0;
      (g.children[1] as Group).position.set(0, above ? 0.4 : -0.4, 0);
      g.scale.setScalar(Math.max(0.0001, (pa ? 1 - f : 0) + (pb ? f : 0)));
      acc.add(g.position.x, g.position.y + (p1.mk.row === "text" ? 0.6 : -0.6), 0, 0.5);
    });

    acc.add(colX(-1) - 1.2, 0, 0, 0.5);
    acc.writeTo(frame.bounds);
    if (facc.empty) frame.focus.copy(frame.bounds);
    else facc.writeTo(frame.focus);
    frame.focus.getCenter(frame.focusPoint);
    frame.elevation = 0.16;
    frame.ready = true;
  });

  const cur = trace.steps[Math.min(trace.steps.length - 1, idx)].state;
  const glyph = (r: Row): string => {
    if (r.kind === "text") return st.text[r.i];
    if (r.kind === "pattern") return st.pattern?.[r.i] ?? "";
    return cur.aux[r.aux ?? 0]?.values[r.i] ?? "";
  };
  const color = (s: VisualState) => STATE_STYLE[s].color;
  const markerColor = (label: string) => {
    for (const s of trace.steps) {
      const mk = s.state.markers.find((x) => x.label === label);
      if (mk) return color(mk.state);
    }
    return text;
  };
  const windowColor = (label: string) => {
    for (const s of trace.steps) {
      const w = s.state.windows.find((x) => x.label === label);
      if (w) return color(w.state);
    }
    return text;
  };

  return (
    <group>
      <primitive object={tiles} />
      {rows.map((r, k) => (
        <group
          key={`g${k}`}
          ref={(el) => {
            labelRefs.current[k] = el;
          }}
        >
          <Text
            font={FONT}
            fontSize={r.kind === "aux" ? 0.42 : 0.5}
            color="#ffffff"
            outlineWidth={0.035}
            outlineColor="#05070c"
            anchorX="center"
            anchorY="middle"
          >
            {glyph(r)}
          </Text>
        </group>
      ))}
      {/* Index labels under the text, row labels on the left. */}
      {labels &&
        st.text.map((_, i) => (
          <Text
            key={`i${i}`}
            font={FONT}
            fontSize={0.26}
            color={dim}
            anchorX="center"
            anchorY="top"
            position={[colX(i), -TILE / 2 - 0.08, 0.1]}
          >
            {String(i)}
          </Text>
        ))}
      <Text
        font={FONT}
        fontSize={0.34}
        color={dim}
        anchorX="right"
        anchorY="middle"
        position={[colX(0) - 0.85, 0, 0.1]}
      >
        text
      </Text>
      {m > 0 && (
        <Text
          font={FONT}
          fontSize={0.34}
          color={dim}
          anchorX="right"
          anchorY="middle"
          position={[colX(0) - 0.85, PATTERN_Y, 0.1]}
        >
          pattern
        </Text>
      )}
      {st.aux.map((a, k) => (
        <group key={`aux${k}`}>
          <Text
            font={FONT}
            fontSize={0.34}
            color={dim}
            anchorX="right"
            anchorY="middle"
            position={[colX(0) - 0.85, auxY(k), 0.1]}
          >
            {a.label}
          </Text>
          {a.cols.map((h, i) => (
            <Text
              key={`h${i}`}
              font={FONT}
              fontSize={0.34}
              color={text}
              anchorX="center"
              anchorY="bottom"
              position={[colX(i), auxY(k) + TILE / 2 + 0.1, 0.1]}
            >
              {h}
            </Text>
          ))}
        </group>
      ))}
      {windowLabels.map((label, wi) => (
        <group
          key={`w${label}`}
          visible={false}
          ref={(el) => {
            windowRefs.current[wi] = el;
          }}
        >
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} geometry={bar}>
              <meshStandardMaterial
                color={windowColor(label)}
                emissive={windowColor(label)}
                emissiveIntensity={label === "window" ? 1.25 : 0.6}
                toneMapped={label !== "window"}
              />
            </mesh>
          ))}
          <group>
            <Text
              font={FONT}
              fontSize={0.28}
              color={windowColor(label)}
              anchorX="right"
              anchorY="top"
            >
              {label}
            </Text>
          </group>
        </group>
      ))}
      {markerLabels.map((label, mi) => (
        <group
          key={`m${label}`}
          visible={false}
          ref={(el) => {
            markerRefs.current[mi] = el;
          }}
        >
          <mesh>
            <coneGeometry args={[0.15, 0.3, 3]} />
            <meshBasicMaterial color={markerColor(label)} toneMapped={false} />
          </mesh>
          <group>
            <Text
              font={FONT}
              fontSize={0.34}
              color={markerColor(label)}
              anchorX="center"
              anchorY="middle"
            >
              {label}
            </Text>
          </group>
        </group>
      ))}
    </group>
  );
}
