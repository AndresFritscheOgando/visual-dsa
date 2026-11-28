import { Grid, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  Bloom,
  DepthOfField,
  EffectComposer,
  ToneMapping,
  Vignette,
} from "@react-three/postprocessing";
import { type DepthOfFieldEffect, ToneMappingMode } from "postprocessing";
import { type ReactElement, type ReactNode, useMemo, useRef } from "react";
import { AgXToneMapping, HalfFloatType, type PointLight, Vector3 } from "three";
import type { AnyTrace } from "../../engine/types";
import { type Quality, usePlayer, usePlayerStore } from "../store";
import { SCENE_THEME } from "../theme";
import { CameraRig, HERO_FOV } from "./CameraRig";
import { createFrame, FrameContext, useStageFrame } from "./frame";
import { StageSwitch } from "./StageSwitch";

/** One authoritative key direction shared by every light that depends on it. */
const KEY_DIR: [number, number, number] = [6, 11, 8];

function Lights() {
  const frame = useStageFrame();
  const focusLight = useRef<PointLight>(null);
  useFrame(() => {
    const l = focusLight.current;
    if (!l || !frame.ready) return;
    // Active elements light their surroundings: a practical that follows focus.
    l.position.set(frame.focusPoint.x, frame.focusPoint.y + 3.5, frame.focusPoint.z + 4);
  });
  return (
    <>
      <hemisphereLight args={["#9fb4ff", "#151a26", 0.55]} />
      <directionalLight position={KEY_DIR} intensity={1.45} color="#fff4e8" />
      <directionalLight position={[-7, 5, -9]} intensity={0.9} color="#7aa2ff" />
      <pointLight ref={focusLight} intensity={14} distance={16} decay={2} color="#bfe9ff" />
    </>
  );
}

function Floor() {
  const frame = useStageFrame();
  const theme = usePlayer((s) => s.theme);
  const ref = useRef<import("three").Mesh>(null);
  useFrame(() => {
    if (ref.current && frame.ready) {
      ref.current.position.y = frame.bounds.min.y - 0.8;
      ref.current.position.x = (frame.bounds.min.x + frame.bounds.max.x) / 2;
    }
  });
  const c = theme === "dark" ? ["#1a2130", "#253049"] : ["#c9d1df", "#b3bdcf"];
  return (
    <Grid
      ref={ref}
      args={[10, 10]}
      infiniteGrid
      cellSize={1}
      sectionSize={5}
      cellThickness={0.6}
      sectionThickness={1}
      cellColor={c[0]}
      sectionColor={c[1]}
      fadeDistance={140}
      fadeStrength={2.2}
    />
  );
}

/** World-unit depth around the focus point that stays fully sharp, as a share of scene size. */
const DOF_RANGE_SHARE = 0.6;
const DOF_RANGE_MIN = 6;

function Effects({ quality }: { quality: Quality }) {
  const frame = useStageFrame();
  const camera = usePlayer((s) => s.camera);
  const reduced = usePlayer((s) => s.reducedMotion);
  const debug = usePlayer((s) => s.debug);
  const dofRef = useRef<DepthOfFieldEffect>(null);
  const span = useMemo(() => new Vector3(), []);
  useFrame(() => {
    const dof = dofRef.current;
    if (!dof || !frame.ready) return;
    // The wrapper copies `target` only on React renders; the stage moves focus every frame.
    dof.target?.copy(frame.focusPoint);
    // focusRange is in world units: keep the whole focused band (bars + labels) sharp.
    const size = frame.bounds.getSize(span).length();
    dof.cocMaterial.focusRange = Math.max(DOF_RANGE_MIN, size * DOF_RANGE_SHARE);
  });
  if (quality === "low" || debug.nopost) return null;
  const dof = quality === "high" && camera === "cinematic" && !reduced && !debug.nodof;
  return (
    // Remount when the set of passes changes: swapping effect children in place
    // leaves the composer presenting a stale frame.
    <EffectComposer
      key={`${dof}-${debug.nobloom}`}
      multisampling={4}
      frameBufferType={HalfFloatType}
    >
      {[
        debug.nobloom ? null : (
          <Bloom
            key="bloom"
            mipmapBlur
            luminanceThreshold={1.0}
            luminanceSmoothing={0.2}
            intensity={quality === "high" ? 0.85 : 0.6}
            radius={0.7}
          />
        ),
        dof ? (
          <DepthOfField
            key="dof"
            ref={dofRef}
            target={frame.focusPoint}
            focusRange={DOF_RANGE_MIN}
            bokehScale={1.2}
            resolutionScale={1}
          />
        ) : null,
        <Vignette key="vignette" offset={0.32} darkness={0.55} />,
        <ToneMapping key="tone" mode={ToneMappingMode.AGX} />,
      ].filter((x): x is ReactElement => x !== null)}
    </EffectComposer>
  );
}

/** Ignore performance declines during startup (shader compile, font load). */
const WARMUP_MS = 5000;

export function Scene({
  trace,
  children,
  drift = true,
  hero = false,
  captionBand = true,
}: {
  trace: AnyTrace;
  children?: ReactNode;
  drift?: boolean;
  /** Frame the whole scene with a slow orbit drift (home page). */
  hero?: boolean;
  /** Reserve the lower part of the frame for overlaid captions. */
  captionBand?: boolean;
}) {
  const store = usePlayerStore();
  const quality = usePlayer((s) => s.quality);
  const theme = usePlayer((s) => s.theme);
  const frame = useMemo(() => createFrame(), []);
  // Shader compilation stalls the first seconds; that isn't a slow device.
  const mountedAt = useMemo(() => performance.now(), []);
  const bg = SCENE_THEME[theme].background;
  return (
    <Canvas
      dpr={quality === "high" ? [1, 2] : [1, 1.5]}
      camera={{ fov: HERO_FOV, near: 0.1, far: 1200, position: [0, 8, 40] }}
      gl={{ antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = AgXToneMapping;
      }}
    >
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, 40, 200]} />
      <PerformanceMonitor
        bounds={() => [40, 1000]}
        flipflops={2}
        onDecline={() => {
          if (performance.now() - mountedAt > WARMUP_MS) store.getState().autoDowngrade();
        }}
      />
      <FrameContext.Provider value={frame}>
        <Lights />
        <Floor />
        <StageSwitch trace={trace} />
        {children}
        <CameraRig drift={drift} hero={hero} captionBand={captionBand} />
        <Effects quality={quality} />
      </FrameContext.Provider>
    </Canvas>
  );
}
