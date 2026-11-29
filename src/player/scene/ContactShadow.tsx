import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  OrthographicCamera,
  PlaneGeometry,
  ShaderMaterial,
  WebGLRenderTarget,
} from "three";
import { HorizontalBlurShader } from "three/examples/jsm/shaders/HorizontalBlurShader.js";
import { VerticalBlurShader } from "three/examples/jsm/shaders/VerticalBlurShader.js";

/**
 * Soft contact shadows on a square plane, the technique of drei's ContactShadows:
 * render the scene's depth looking up from the floor (darker where closer), then blur.
 * Differs from drei on purpose:
 * - it clears its own targets (the effect composer turns the renderer's autoClear off,
 *   and uncleared targets accumulate into a dark slab over the whole plane);
 * - the blur runs on its own fullscreen camera, so the plane can sit anywhere;
 * - size and reach change in place instead of rebuilding render targets.
 */
export interface ContactShadow {
  /** Place this group on the floor, centered under the elements. */
  group: Group;
  /** Plane edge length and how far above the plane elements still cast, in world units. */
  setSize(size: number, reach: number): void;
}

export function useContactShadow({
  resolution = 1024,
  color,
  opacity,
  blur,
}: {
  resolution?: number;
  color: string;
  opacity: number;
  /** Blur radius in texels of the shadow map (the 9-tap kernel spans ±4 taps). */
  blur: number;
}): ContactShadow {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);

  const parts = useMemo(() => {
    const target = new WebGLRenderTarget(resolution, resolution);
    const targetBlur = new WebGLRenderTarget(resolution, resolution);
    target.texture.generateMipmaps = targetBlur.texture.generateMipmaps = false;

    const depth = new MeshDepthMaterial();
    depth.depthTest = depth.depthWrite = false;
    const uColor = { value: new Color() };
    depth.onBeforeCompile = (shader) => {
      shader.uniforms.ucolor = uColor;
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", "uniform vec3 ucolor;\nvoid main() {")
        .replace(
          "vec4( vec3( 1.0 - fragCoordZ ), opacity );",
          "vec4( ucolor * fragCoordZ * 2.0, 1.0 - fragCoordZ );",
        );
    };

    // Fullscreen blur: a unit quad seen by a unit orthographic camera, both at the origin.
    const quadGeo = new PlaneGeometry(1, 1);
    const quad = new Mesh(quadGeo);
    const quadCam = new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, -1, 1);
    const hBlur = new ShaderMaterial(HorizontalBlurShader);
    const vBlur = new ShaderMaterial(VerticalBlurShader);
    hBlur.depthTest = vBlur.depthTest = false;

    // The visible plane and the depth camera share a group turned so the camera looks up.
    const planeGeo = new PlaneGeometry(1, 1).rotateX(Math.PI / 2);
    const shown = new MeshBasicMaterial({
      map: target.texture,
      transparent: true,
      depthWrite: false,
    });
    const plane = new Mesh(planeGeo, shown);
    plane.rotation.x = -Math.PI / 2;
    const camera = new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 4);
    const group = new Group();
    group.rotation.x = Math.PI / 2;
    group.add(plane, camera);

    return {
      target,
      targetBlur,
      depth,
      uColor,
      quadGeo,
      quad,
      quadCam,
      hBlur,
      vBlur,
      planeGeo,
      shown,
      plane,
      camera,
      group,
    };
  }, [resolution]);

  useEffect(() => {
    parts.uColor.value.set(color);
    parts.shown.opacity = opacity;
  }, [parts, color, opacity]);

  useEffect(
    () => () => {
      for (const d of [
        parts.target,
        parts.targetBlur,
        parts.depth,
        parts.quadGeo,
        parts.hBlur,
        parts.vBlur,
        parts.planeGeo,
        parts.shown,
      ])
        d.dispose();
    },
    [parts],
  );

  const handle = useMemo<ContactShadow>(
    () => ({
      group: parts.group,
      setSize(size, reach) {
        // Same flip as drei: the depth camera sees the floor mirrored.
        parts.plane.scale.set(size, -1, size);
        const c = parts.camera;
        if (c.right !== size / 2 || c.far !== reach) {
          c.left = c.bottom = -size / 2;
          c.right = c.top = size / 2;
          c.far = reach;
          c.updateProjectionMatrix();
        }
      },
    }),
    [parts],
  );

  useFrame(() => {
    const { target, targetBlur, depth, quad, quadCam, hBlur, vBlur, plane, camera } = parts;
    const bg = scene.background;
    const override = scene.overrideMaterial;
    const autoClear = gl.autoClear;
    const clearAlpha = gl.getClearAlpha();
    gl.autoClear = false;
    gl.setClearAlpha(0);

    plane.visible = false;
    scene.background = null;
    scene.overrideMaterial = depth;
    gl.setRenderTarget(target);
    gl.clear();
    gl.render(scene, camera);
    scene.overrideMaterial = override;
    scene.background = bg;
    plane.visible = true;

    // Two separable blur passes (wide, then fine), ping-ponging through targetBlur.
    for (const k of [1, 0.4]) {
      quad.material = hBlur;
      hBlur.uniforms.tDiffuse.value = target.texture;
      hBlur.uniforms.h.value = (blur * k) / 4 / target.width;
      gl.setRenderTarget(targetBlur);
      gl.clear();
      gl.render(quad, quadCam);
      quad.material = vBlur;
      vBlur.uniforms.tDiffuse.value = targetBlur.texture;
      vBlur.uniforms.v.value = (blur * k) / 4 / target.width;
      gl.setRenderTarget(target);
      gl.clear();
      gl.render(quad, quadCam);
    }

    gl.setRenderTarget(null);
    gl.setClearAlpha(clearAlpha);
    gl.autoClear = autoClear;
  });

  return handle;
}
