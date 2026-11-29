/**
 * JS ports of three's AgX and Neutral tone mappers (tonemapping_pars_fragment), so
 * colours that must land on screen exactly (the backdrop, fog) can be solved for:
 * `sceneColorFor(display, op)` returns the linear scene value that tone-maps to `display`.
 * Both the post-processing ToneMapping effect and the renderer use these same functions.
 */
export type ToneOperator = "agx" | "neutral";
export type RGB = [number, number, number];

/** GLSL mat3(c0, c1, c2) is column-major: M·v = c0·v.x + c1·v.y + c2·v.z. */
type Mat3 = [RGB, RGB, RGB];
const mul = (m: Mat3, v: RGB): RGB => [
  m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2],
  m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2],
  m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2],
];

const SRGB_TO_REC2020: Mat3 = [
  [0.6274, 0.0691, 0.0164],
  [0.3293, 0.9195, 0.088],
  [0.0433, 0.0113, 0.8956],
];
const REC2020_TO_SRGB: Mat3 = [
  [1.6605, -0.1246, -0.0182],
  [-0.5876, 1.1329, -0.1006],
  [-0.0728, -0.0083, 1.1187],
];
const AGX_INSET: Mat3 = [
  [0.856627153315983, 0.137318972929847, 0.11189821299995],
  [0.0951212405381588, 0.761241990602591, 0.0767994186031903],
  [0.0482516061458583, 0.101439036467562, 0.811302368396859],
];
const AGX_OUTSET: Mat3 = [
  [1.1271005818144368, -0.1413297634984383, -0.14132976349843826],
  [-0.11060664309660323, 1.157823702216272, -0.11060664309660294],
  [-0.016493938717834573, -0.016493938717834257, 1.2519364065950405],
];
const AGX_MIN_EV = -12.47393;
const AGX_MAX_EV = 4.026069;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

function contrast(x: number): number {
  const x2 = x * x;
  const x4 = x2 * x2;
  return (
    15.5 * x4 * x2 -
    40.14 * x4 * x +
    31.96 * x4 -
    6.868 * x2 * x +
    0.4298 * x2 +
    0.1191 * x -
    0.00232
  );
}

export function agx(c: RGB): RGB {
  let v = mul(AGX_INSET, mul(SRGB_TO_REC2020, c));
  v = v.map((x) =>
    contrast(clamp01((Math.log2(Math.max(x, 1e-10)) - AGX_MIN_EV) / (AGX_MAX_EV - AGX_MIN_EV))),
  ) as RGB;
  v = mul(AGX_OUTSET, v).map((x) => Math.max(0, x) ** 2.2) as RGB;
  return mul(REC2020_TO_SRGB, v).map(clamp01) as RGB;
}

export function neutral(c: RGB): RGB {
  const start = 0.8 - 0.04;
  const x = Math.min(...c);
  const offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  let v = c.map((k) => k - offset) as RGB;
  const peak = Math.max(...v);
  if (peak < start) return v;
  const d = 1 - start;
  const newPeak = 1 - (d * d) / (peak + d - start);
  v = v.map((k) => (k * newPeak) / peak) as RGB;
  const g = 1 - 1 / (0.15 * (peak - newPeak) + 1);
  return v.map((k) => k + (newPeak - k) * g) as RGB;
}

export const toneMap = (c: RGB, op: ToneOperator): RGB => (op === "agx" ? agx(c) : neutral(c));

export const srgbToLinear = (x: number) =>
  x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
export const linearToSrgb = (x: number) =>
  x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055;

export function hexToSrgb(hex: string): RGB {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
export const hexToLinear = (hex: string): RGB => hexToSrgb(hex).map(srgbToLinear) as RGB;

/**
 * Linear scene colour that the operator maps onto the given display colour.
 * Both operators are monotone per channel with mild crosstalk (AgX), so a few
 * Gauss-Seidel sweeps of per-channel bisection in log space converge reliably.
 * Targets outside the operator's gamut land on the closest reachable value.
 */
export function sceneColorFor(displayHex: string, op: ToneOperator): RGB {
  const target = hexToLinear(displayHex);
  const u = target.map((k) => Math.log(Math.max(k, 1e-4))) as RGB;
  const at = (v: RGB) => toneMap(v.map(Math.exp) as RGB, op);
  for (let sweep = 0; sweep < 12; sweep++) {
    for (let j = 0; j < 3; j++) {
      let lo = -14;
      let hi = 4;
      for (let k = 0; k < 40; k++) {
        u[j] = (lo + hi) / 2;
        if (at(u)[j] < target[j]) lo = u[j];
        else hi = u[j];
      }
    }
  }
  return u.map(Math.exp) as RGB;
}

/** WCAG relative luminance of an sRGB hex colour. */
export function luminance(hex: string): number {
  const [r, g, b] = hexToLinear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two sRGB hex colours. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Mix two hex colours in sRGB space (t = 0 → a). */
export function mixHex(a: string, b: string, t: number): string {
  const ca = hexToSrgb(a);
  const cb = hexToSrgb(b);
  return `#${ca
    .map((k, i) =>
      Math.round((k + (cb[i] - k) * t) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}
