import { MeshStandardMaterial, type MeshStandardMaterialParameters } from "three";

/**
 * MeshStandardMaterial whose emission comes from per-instance color × an
 * `aGlow` instanced attribute. Lets one InstancedMesh carry both plain lit
 * elements and HDR-emissive "active" elements that cross the bloom threshold.
 */
export function createGlowMaterial(
  params: MeshStandardMaterialParameters = {},
): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({ roughness: 0.42, metalness: 0.08, ...params });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aGlow;\nvarying float vGlow;",
      )
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = aGlow;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlow;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\ntotalEmissiveRadiance += vColor.rgb * vGlow;\n#endif",
      );
  };
  mat.customProgramCacheKey = () => "glow-instanced-v1";
  return mat;
}
