import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FAMILIES } from "../../src/engine/module";
import { stageLook } from "../../src/player/scene/Scene";
import {
  FAMILY_TINT,
  SCENE_THEME,
  STATE_COLORS,
  STATE_LIST,
  type ThemeName,
} from "../../src/player/theme";
import {
  agx,
  contrastRatio,
  hexToLinear,
  linearToSrgb,
  neutral,
  sceneColorFor,
  toneMap,
} from "../../src/player/toneMap";

const THEMES: ThemeName[] = ["dark", "light"];

/** Every backdrop color a stage of this theme can show: each cove stop, per family. */
function backdrops(theme: ThemeName): string[] {
  const out = new Set<string>();
  for (const family of [undefined, ...FAMILIES]) {
    const look = stageLook(theme, family);
    for (const c of [look.wall, look.horizon, look.floor, look.pool]) out.add(c);
  }
  return [...out];
}

describe("stage look (docs/specs/stage-look.md)", () => {
  for (const theme of THEMES) {
    it(`every ${theme} state color keeps 3:1 against every ${theme} backdrop`, () => {
      const failures: string[] = [];
      for (const st of STATE_LIST) {
        for (const bg of backdrops(theme)) {
          const ratio = contrastRatio(STATE_COLORS[theme][st], bg);
          if (ratio < 3)
            failures.push(`${st} ${STATE_COLORS[theme][st]} on ${bg}: ${ratio.toFixed(2)}`);
        }
      }
      expect(failures).toEqual([]);
    });
  }

  it("every family has a tint", () => {
    for (const f of FAMILIES) expect(FAMILY_TINT[f]).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("states stay distinct from each other within a theme", () => {
    for (const theme of THEMES) {
      const hexes = STATE_LIST.map((s) => STATE_COLORS[theme][s]);
      expect(new Set(hexes).size).toBe(hexes.length);
    }
  });

  it("solved cove colors land on screen as specified", () => {
    for (const theme of THEMES) {
      const op = theme === "dark" ? "agx" : "neutral";
      for (const hex of backdrops(theme)) {
        // Within one 8-bit step of the specified display color, per channel.
        const shown = toneMap(sceneColorFor(hex, op), op).map(linearToSrgb);
        const want = hexToLinear(hex).map(linearToSrgb);
        for (const [i, v] of shown.entries()) expect(Math.abs(v - want[i]) * 255).toBeLessThan(1);
      }
    }
  });

  it("tone mapper ports match known reference points", () => {
    // Neutral leaves mid values alone; both map black to black.
    expect(neutral([0.3, 0.4, 0.5]).map((v) => +v.toFixed(3))).toEqual([0.26, 0.36, 0.46]);
    expect(agx([0, 0, 0]).every((v) => v < 0.001)).toBe(true);
    expect(agx([1e3, 1e3, 1e3]).every((v) => v > 0.95)).toBe(true);
  });

  it("the page's cove CSS variables match the scene's cove", () => {
    const css = readFileSync("src/styles/global.css", "utf8");
    const block = (sel: string) => css.slice(css.indexOf(sel), css.indexOf("}", css.indexOf(sel)));
    for (const [theme, sel] of [
      ["dark", ":root {"],
      ["light", '[data-theme="light"] {'],
    ] as const) {
      const b = block(sel);
      const cove = SCENE_THEME[theme].cove;
      expect(b).toContain(`--cove-wall: ${cove.wall};`);
      expect(b).toContain(`--cove-floor: ${cove.floor};`);
      expect(b).toContain(`--cove-pool: ${cove.pool};`);
    }
  });
});
