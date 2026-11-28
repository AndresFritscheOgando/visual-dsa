import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { type ComponentRef, useEffect, useMemo, useRef } from "react";
import { type Fog, MathUtils, type PerspectiveCamera, Vector3 } from "three";
import { usePlayer, usePlayerStore } from "../store";
import { useStageFrame } from "./frame";

/** Locked hero lens (≈ 50 mm equivalent). */
export const HERO_FOV = 40;

/**
 * Camera direction: distances are derived from subject bounds (fit-to-bounds),
 * one frame-rate-independent smoothing stage per mode, explicit handoffs.
 */
export function CameraRig({
  drift = true,
  hero = false,
  captionBand = true,
}: {
  drift?: boolean;
  hero?: boolean;
  /** Leave room at the bottom of the frame for overlaid captions. */
  captionBand?: boolean;
}) {
  const frame = useStageFrame();
  const store = usePlayerStore();
  const mode = usePlayer((s) => s.camera);
  const reduced = usePlayer((s) => s.reducedMotion);
  const { camera, size, scene } = useThree();
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const state = useMemo(
    () => ({
      pos: new Vector3(),
      target: new Vector3(),
      desiredPos: new Vector3(),
      desiredTarget: new Vector3(),
      center: new Vector3(),
      ext: new Vector3(),
      dir: new Vector3(),
      init: false,
    }),
    [],
  );
  const effective = mode === "cinematic" && reduced ? "fixed" : mode;
  const prevMode = useRef(effective);

  // Handoff: the next mode starts from wherever the camera currently is.
  useEffect(() => {
    if (prevMode.current === effective) return;
    state.pos.copy(camera.position);
    if (prevMode.current === "orbit" && controls.current)
      state.target.copy(controls.current.target);
    if (effective === "orbit" && controls.current) {
      controls.current.target.copy(state.target);
      controls.current.update();
    }
    prevMode.current = effective;
  }, [effective, camera, state]);

  useFrame((r, delta) => {
    if (!frame.ready) return;
    const dt = Math.min(delta, 0.1);
    const cam = camera as PerspectiveCamera;
    if (cam.fov !== HERO_FOV) {
      cam.fov = HERO_FOV;
      cam.updateProjectionMatrix();
    }
    // Establishing shot: the first step frames the whole scene; the camera moves in once
    // the algorithm starts acting on a region.
    const follow = effective === "cinematic" && !hero && store.getState().t >= 1;
    const box = follow ? frame.focus : frame.bounds;
    box.getCenter(state.center);
    box.getSize(state.ext);
    if (follow) {
      // Keep context around the focus: never tighter than 50% of the scene.
      const full = frame.bounds.getSize(new Vector3());
      state.ext.x = Math.max(state.ext.x, full.x * 0.5, 8);
      state.ext.y = Math.max(state.ext.y, full.y * 0.5, 6);
      state.ext.z = Math.max(state.ext.z, full.z * 0.5);
    }
    const elapsed = r.clock.elapsedTime;
    const base = frame.elevation ?? 0.26;
    const az = hero
      ? Math.sin(elapsed * 0.12) * 0.45
      : effective === "cinematic" && drift
        ? Math.sin(elapsed * 0.08) * 0.22
        : 0;
    const el = effective === "cinematic" ? base + 0.04 + Math.sin(elapsed * 0.05) * 0.04 : base;
    // Apparent extents as seen from elevation `el` (subject-size driven fit).
    const apparentH = state.ext.y * Math.cos(el) + state.ext.z * Math.sin(el);
    const depth = state.ext.z * Math.cos(el) + state.ext.y * Math.sin(el);
    const aspect = size.width / Math.max(1, size.height);
    const halfV = MathUtils.degToRad(HERO_FOV / 2);
    const fitH = (apparentH * 1.18) / 2 / Math.tan(halfV);
    const fitW = state.ext.x / 2 / (Math.tan(halfV) * aspect);
    const dist = Math.max(fitH, fitW) * 1.05 + depth / 2 + 1;
    state.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    // Compose the subject above the caption band (lower ~18% of the frame).
    state.desiredTarget.copy(state.center);
    if (!hero && captionBand) {
      state.desiredTarget.y -= (apparentH * 0.14 + 0.6) * Math.cos(el);
      state.desiredTarget.z += apparentH * 0.14 * Math.sin(el);
    }
    state.desiredPos.copy(state.center).addScaledVector(state.dir, dist);

    // Fog tracks the framing distance so depth reads at every scale.
    const fog = scene.fog as Fog | null;
    if (fog) {
      fog.near = dist + depth;
      fog.far = dist * 3 + depth + 40;
    }

    if (effective === "orbit") {
      if (!state.init) {
        camera.position.copy(state.desiredPos);
        state.init = true;
      }
      controls.current?.update();
      return;
    }
    if (!state.init) {
      state.pos.copy(state.desiredPos);
      state.target.copy(state.desiredTarget);
      state.init = true;
    }
    const k = effective === "cinematic" ? 2.0 : 3.5;
    const alpha = 1 - Math.exp(-k * dt);
    state.pos.lerp(state.desiredPos, alpha);
    state.target.lerp(state.desiredTarget, alpha);
    camera.position.copy(state.pos);
    camera.lookAt(state.target);
  });

  return effective === "orbit" ? (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minPolarAngle={0.15}
      maxPolarAngle={Math.PI / 2 - 0.02}
    />
  ) : null;
}
