import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Bloom,
  DepthOfField,
  EffectComposer,
  ToneMapping,
  Vignette,
} from "@react-three/postprocessing";
import { type DepthOfFieldEffect, ToneMappingMode } from "postprocessing";
import { type ReactElement, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  AgXToneMapping,
  BackSide,
  Color,
  type DirectionalLight,
  HalfFloatType,
  type HemisphereLight,
  type Mesh,
  NeutralToneMapping,
  PMREMGenerator,
  type PointLight,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Family } from "../../engine/module";
import type { AnyTrace } from "../../engine/types";
import { GLOW_UNIFORMS } from "../glowMaterial";
import { type Quality, usePlayer, usePlayerStore } from "../store";
import { FAMILY_TINT, SCENE_THEME, type SceneTheme, type ThemeName } from "../theme";
import { mixHex, sceneColorFor } from "../toneMap";
import { CameraRig, HERO_FOV } from "./CameraRig";
import { useContactShadow } from "./ContactShadow";
import { createFrame, FrameContext, useStageFrame } from "./frame";
import { StageSwitch } from "./StageSwitch";

/** One authoritative key direction shared by every light that depends on it. */
const KEY_DIR: [number, number, number] = [6, 11, 8];
/** Rim light sits behind and above the stage: it grazes silhouettes, never fills sides. */
const RIM_DIR: [number, number, number] = [-3, 8, -14];

/** The theme's look with the family hue mixed into the cove and rim (display colors). */
export interface StageLook {
  theme: SceneTheme;
  wall: string;
  horizon: string;
  floor: string;
  pool: string;
  rim: string;
}

export function stageLook(themeName: ThemeName, family?: Family): StageLook {
  const theme = SCENE_THEME[themeName];
  const tint = family ? FAMILY_TINT[family] : undefined;
  const { cove } = theme;
  return {
    theme,
    wall: tint ? mixHex(cove.wall, tint, theme.tint.wall) : cove.wall,
    horizon: cove.horizon,
    floor: cove.floor,
    pool: tint ? mixHex(cove.pool, tint, theme.tint.pool) : cove.pool,
    rim: tint ? mixHex("#ffffff", tint, theme.tint.rim) : "#ffffff",
  };
}

/** Linear scene color that lands on screen as `hex` after this theme's tone mapping. */
function exact(hex: string, theme: SceneTheme): Color {
  const [r, g, b] = sceneColorFor(hex, theme.tone);
  return new Color().setRGB(r, g, b);
}

function Lights({ look }: { look: StageLook }) {
  const frame = useStageFrame();
  const focusLight = useRef<PointLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const rim = useRef<DirectionalLight>(null);
  const { light } = look.theme;
  useEffect(() => {
    hemi.current?.color.set(light.hemiSky);
    hemi.current?.groundColor.set(light.hemiGround);
    rim.current?.color.set(look.rim);
  }, [light, look.rim]);
  useFrame(() => {
    const l = focusLight.current;
    if (!l || !frame.ready) return;
    // Active elements light their surroundings: a practical that follows focus.
    l.position.set(frame.focusPoint.x, frame.focusPoint.y + 3.5, frame.focusPoint.z + 4);
  });
  return (
    <>
      <hemisphereLight ref={hemi} intensity={light.hemi} />
      <directionalLight position={KEY_DIR} intensity={light.key} color="#fff4e8" />
      <directionalLight ref={rim} position={RIM_DIR} intensity={light.rim} />
      <pointLight
        ref={focusLight}
        intensity={look.theme.tone === "agx" ? 14 : 6}
        distance={16}
        decay={2}
        color="#bfe9ff"
      />
    </>
  );
}

/** Soft studio reflections from a procedural room: no network fetch, satin highlights. */
function StudioEnvironment({ intensity }: { intensity: number }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    scene.environment = env;
    return () => {
      scene.environment = null;
      env.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  useEffect(() => {
    scene.environmentIntensity = intensity;
  }, [scene, intensity]);
  return null;
}

const COVE_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vDir = wp.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * wp;
  gl_Position.z = gl_Position.w; // always at the far plane
}`;

const COVE_FRAG = /* glsl */ `
uniform vec3 uWall;
uniform vec3 uHorizon;
uniform vec3 uFloor;
uniform vec3 uPool;
uniform vec3 uPoolDir;
uniform float uPoolCos;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float e = d.y;
  // The lit patch behind the elements, on floor and wall alike.
  float pool = smoothstep(uPoolCos, 1.0, dot(d, uPoolDir));
  vec3 floorC = mix(uFloor, uPool, pool);
  vec3 wallC = mix(mix(uHorizon, uWall, smoothstep(0.0, 0.6, e)), uPool, pool * 0.5);
  // The cove: floor bends into wall over a wide band, so there is no visible seam.
  vec3 c = mix(floorC, wallC, smoothstep(-0.3, 0.06, e));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const COVE_LAYER = 1;

/**
 * Studio cove: a seamless gradient where the floor curves into the back wall, drawn on
 * a sphere that follows the camera. Colors are solved through the theme's tone mapper
 * so the cove lands on screen as specified (docs/specs/stage-look.md §3).
 */
function Cove({ look }: { look: StageLook }) {
  const frame = useStageFrame();
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const ref = useRef<Mesh>(null);
  const geometry = useMemo(() => new SphereGeometry(1000, 48, 32), []);
  // The cove lives on its own layer: the main camera sees it, the contact-shadow camera doesn't.
  useEffect(() => {
    camera.layers.enable(COVE_LAYER);
    ref.current?.layers.set(COVE_LAYER);
  }, [camera]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uWall: { value: new Color() },
          uHorizon: { value: new Color() },
          uFloor: { value: new Color() },
          uPool: { value: new Color() },
          uPoolDir: { value: new Vector3(0, 0, -1) },
          uPoolCos: { value: 0.9 },
        },
        vertexShader: COVE_VERT,
        fragmentShader: COVE_FRAG,
        side: BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
      }),
    [],
  );
  useEffect(() => {
    const u = material.uniforms;
    u.uWall.value.copy(exact(look.wall, look.theme));
    u.uHorizon.value.copy(exact(look.horizon, look.theme));
    u.uFloor.value.copy(exact(look.floor, look.theme));
    u.uPool.value.copy(exact(look.pool, look.theme));
    const horizon = exact(look.horizon, look.theme);
    if (scene.fog && "color" in scene.fog) scene.fog.color.copy(horizon);
    scene.background = horizon;
  }, [look, material, scene]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  const tmp = useMemo(() => ({ c: new Vector3(), s: new Vector3() }), []);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    m.position.copy(camera.position);
    if (!frame.ready) return;
    // Aim the pool at the stage and size it to the stage's angular size.
    frame.bounds.getCenter(tmp.c);
    const radius = frame.bounds.getSize(tmp.s).length() / 2;
    const toStage = tmp.c.sub(camera.position);
    const dist = Math.max(1, toStage.length());
    material.uniforms.uPoolDir.value.copy(toStage.normalize());
    material.uniforms.uPoolCos.value = Math.cos(Math.min(1.2, Math.atan((radius * 1.05) / dist)));
  });
  return (
    <mesh
      ref={ref}
      geometry={geometry}
      material={material}
      renderOrder={-1000}
      frustumCulled={false}
    />
  );
}

/** Shadow plane size steps, so the plane doesn't resize every frame of a swap arc. */
const SHADOW_STEP = 6;
/** Shadow reach above the floor: at least this, else the stage's height (fainter with height). */
const SHADOW_FAR_MIN = 4;
/** Shadow softness in world units, whatever the plane size. */
const SHADOW_SOFTNESS = 0.6;
const SHADOW_RES = 1024;

/** Soft contact shadows under the elements (medium and high quality only). */
function StageShadows({ look }: { look: StageLook }) {
  const frame = useStageFrame();
  const [size, setSize] = useState(SHADOW_STEP * 4);
  const shadow = useContactShadow({
    resolution: SHADOW_RES,
    color: look.theme.shadow.color,
    opacity: look.theme.shadow.opacity,
    blur: (SHADOW_SOFTNESS / size) * SHADOW_RES,
  });
  const tmp = useMemo(() => new Vector3(), []);
  useFrame(() => {
    if (!frame.ready) return;
    const b = frame.bounds;
    const floor = frame.floorY ?? b.min.y - 0.12;
    shadow.group.position.set((b.min.x + b.max.x) / 2, floor, (b.min.z + b.max.z) / 2);
    const ext = b.getSize(tmp);
    // Square plane: the blur runs in texture space, so a square keeps it round.
    const want = Math.ceil((Math.max(ext.x, ext.z) + 6) / SHADOW_STEP) * SHADOW_STEP;
    if (want !== size) setSize(want);
    shadow.setSize(want, Math.max(SHADOW_FAR_MIN, Math.ceil(b.max.y - floor + 1)));
  });
  return <primitive object={shadow.group} />;
}

/** Without post-processing the renderer owns tone mapping: the theme's operator. */
function RendererToneMapping({ theme }: { theme: SceneTheme }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.toneMapping = theme.tone === "agx" ? AgXToneMapping : NeutralToneMapping;
  }, [gl, theme]);
  return null;
}

/** World-unit depth around the focus point that stays fully sharp, as a share of scene size. */
const DOF_RANGE_SHARE = 0.6;
const DOF_RANGE_MIN = 6;

function Effects({ quality, theme }: { quality: Quality; theme: SceneTheme }) {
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
  if (quality === "low" || debug.nopost) return <RendererToneMapping theme={theme} />;
  const dof = quality === "high" && camera === "cinematic" && !reduced && !debug.nodof;
  const bloom = theme.bloom > 0 && !debug.nobloom;
  return (
    // Remount when the set of passes changes: swapping effect children in place
    // leaves the composer presenting a stale frame.
    <EffectComposer
      key={`${dof}-${bloom}-${theme.tone}`}
      multisampling={4}
      frameBufferType={HalfFloatType}
    >
      {[
        bloom ? (
          <Bloom
            key="bloom"
            mipmapBlur
            luminanceThreshold={1.0}
            luminanceSmoothing={0.2}
            intensity={quality === "high" ? theme.bloom : theme.bloom * 0.7}
            radius={0.7}
          />
        ) : null,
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
        <Vignette key="vignette" offset={0.32} darkness={theme.vignette} />,
        <ToneMapping
          key="tone"
          mode={theme.tone === "agx" ? ToneMappingMode.AGX : ToneMappingMode.NEUTRAL}
        />,
      ].filter((x): x is ReactElement => x !== null)}
    </EffectComposer>
  );
}

/** Ignore performance declines during startup (shader compile, font load). */
const WARMUP_MS = 5000;

export function Scene({
  trace,
  family,
  children,
  drift = true,
  hero = false,
  captionBand = true,
}: {
  trace: AnyTrace;
  /** Tints the cove and rim light (docs/specs/stage-look.md §4). */
  family?: Family;
  children?: ReactNode;
  drift?: boolean;
  /** Frame the whole scene with a slow orbit drift (home page). */
  hero?: boolean;
  /** Reserve the lower part of the frame for overlaid captions. */
  captionBand?: boolean;
}) {
  const store = usePlayerStore();
  const quality = usePlayer((s) => s.quality);
  const themeName = usePlayer((s) => s.theme);
  const frame = useMemo(() => createFrame(), []);
  const look = useMemo(() => stageLook(themeName, family), [themeName, family]);
  // Shader compilation stalls the first seconds; that isn't a slow device.
  const mountedAt = useMemo(() => performance.now(), []);
  GLOW_UNIFORMS.uGlowScale.value = look.theme.glow;
  return (
    <Canvas
      dpr={quality === "high" ? [1, 2] : [1, 1.5]}
      camera={{ fov: HERO_FOV, near: 0.1, far: 1200, position: [0, 8, 40] }}
      gl={{ antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: false }}
    >
      <fog attach="fog" args={["#000000", 40, 200]} />
      <PerformanceMonitor
        bounds={() => [40, 1000]}
        flipflops={2}
        onDecline={() => {
          if (performance.now() - mountedAt > WARMUP_MS) store.getState().autoDowngrade();
        }}
      />
      <FrameContext.Provider value={frame}>
        <StudioEnvironment intensity={look.theme.light.env} />
        <Cove look={look} />
        <Lights look={look} />
        {quality !== "low" && <StageShadows look={look} />}
        <StageSwitch trace={trace} />
        {children}
        <CameraRig drift={drift} hero={hero} captionBand={captionBand} />
        <Effects quality={quality} theme={look.theme} />
      </FrameContext.Provider>
    </Canvas>
  );
}
