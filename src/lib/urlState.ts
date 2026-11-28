import type { GridInput, SettingValues } from "../engine/module";

/** Query keys reserved for view state (never used as algorithm setting keys). */
export const VIEW_KEYS = {
  camera: "cam",
  quality: "q",
  speed: "x",
  lang: "code",
  step: "s",
  grid: "g",
};

export function readQuery(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const out: Record<string, string> = {};
  new URLSearchParams(window.location.search).forEach((v, k) => {
    out[k] = v;
  });
  return out;
}

export function buildQuery(
  values: SettingValues,
  view: Record<string, string | number | undefined>,
): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(values)) p.set(k, String(v));
  for (const [k, v] of Object.entries(view)) if (v !== undefined && v !== "") p.set(k, String(v));
  return p.toString();
}

/* Grid encoding: "<rows>x<cols>.<start>.<goal>.<base64 bitset>" */
export function encodeGrid(g: GridInput): string {
  const bytes = new Uint8Array(Math.ceil(g.walls.length / 8));
  g.walls.forEach((w, i) => {
    if (w) bytes[i >> 3] |= 1 << (i & 7);
  });
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  const b64 = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${g.rows}x${g.cols}.${g.start}.${g.goal}.${b64}`;
}

export function decodeGrid(s: string): GridInput | undefined {
  const m = s.match(/^(\d+)x(\d+)\.(\d+)\.(\d+)\.([\w-]*)$/);
  if (!m) return undefined;
  const rows = Number(m[1]);
  const cols = Number(m[2]);
  if (rows < 3 || cols < 3 || rows > 60 || cols > 80) return undefined;
  const start = Number(m[3]);
  const goal = Number(m[4]);
  const total = rows * cols;
  if (start >= total || goal >= total) return undefined;
  try {
    const bin = atob(m[5].replace(/-/g, "+").replace(/_/g, "/"));
    const walls = new Uint8Array(total);
    for (let i = 0; i < total; i++) walls[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1;
    walls[start] = 0;
    walls[goal] = 0;
    return { rows, cols, walls, start, goal };
  } catch {
    return undefined;
  }
}
