import {
  type BufferGeometry,
  Float32BufferAttribute,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** Shared by every glow material: the theme's multiplier on state emission. */
export const GLOW_UNIFORMS = { uGlowScale: { value: 1 } };

/** World-space corner radius of bevelled boxes, whatever their instance scale. */
export const BEVEL_RADIUS = 0.11;

export interface GlowMaterialOptions extends MeshStandardMaterialParameters {
  /**
   * Keep rounded-box corners at BEVEL_RADIUS in world units under non-uniform instance
   * scale, instead of stretching them. Only for geometry from `bevelBox`.
   */
  bevel?: boolean;
}

/**
 * Satin MeshStandardMaterial whose emission comes from per-instance color × an
 * `aGlow` instanced attribute. Lets one InstancedMesh carry both plain lit
 * elements and HDR-emissive "active" elements that cross the bloom threshold.
 */
export function createGlowMaterial({
  bevel = false,
  ...params
}: GlowMaterialOptions = {}): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({ roughness: 0.55, metalness: 0, ...params });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGlowScale = GLOW_UNIFORMS.uGlowScale;
    shader.uniforms.uBevel = { value: BEVEL_RADIUS };
    let vs = shader.vertexShader.replace(
      "#include <common>",
      "#include <common>\nattribute float aGlow;\nvarying float vGlow;",
    );
    if (bevel) {
      vs = vs
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec4 aBevel;\nuniform float uBevel;",
        )
        // Undo the instance scale's squash on the corner normals (see `bevelBox`).
        .replace(
          "#include <beginnormal_vertex>",
          `#include <beginnormal_vertex>
#ifdef USE_INSTANCING
  vec3 bevelScale = max(vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)), vec3(1e-4));
  if (aBevel.w > 0.0) objectNormal *= bevelScale;
#endif`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
#ifdef USE_INSTANCING
  if (aBevel.w > 0.0) {
    float bevelR = min(uBevel, aBevel.w * min(bevelScale.x, min(bevelScale.y, bevelScale.z)));
    transformed += aBevel.xyz * (aBevel.w - bevelR / bevelScale);
  }
#endif`,
        );
    }
    shader.vertexShader = vs.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvGlow = aGlow;",
    );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vGlow;\nuniform float uGlowScale;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\ntotalEmissiveRadiance += vColor.rgb * vGlow * uGlowScale;\n#endif",
      );
  };
  mat.customProgramCacheKey = () => (bevel ? "glow-instanced-bevel-v2" : "glow-instanced-v2");
  return mat;
}

/**
 * A rounded box whose corners `createGlowMaterial({ bevel: true })` rebuilds at a fixed
 * world radius. Every vertex of RoundedBoxGeometry sits at `inner·sign + normal·r`;
 * `aBevel.xyz = sign − normal` and `aBevel.w = r` let the shader move the inner point
 * with the instance scale while keeping the arc at BEVEL_RADIUS.
 * `r` is the largest radius the box may show at scale 1.
 */
export function bevelBox(
  w: number,
  h: number,
  d: number,
  segments = 4,
  offset: [number, number, number] = [0, 0, 0],
): BufferGeometry {
  const r = 0.45 * Math.min(w, h, d);
  const g = new RoundedBoxGeometry(w, h, d, segments, r);
  const pos = g.getAttribute("position");
  const nor = g.getAttribute("normal");
  const out = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const n = [nor.getX(i), nor.getY(i), nor.getZ(i)];
    for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.sign(p[k]) - n[k];
    out[i * 4 + 3] = r;
  }
  g.setAttribute("aBevel", new Float32BufferAttribute(out, 4));
  g.translate(...offset);
  return g;
}
