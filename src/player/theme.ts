import { Color } from "three";
import type { Family } from "../engine/module";
import type { VisualState } from "../engine/types";
import type { ToneOperator } from "./toneMap";

/**
 * Shared visual language. Every state has a color AND a non-color cue
 * (lift, scale, glow) so it reads for colorblind learners too.
 * `glow` is HDR emission: only values > ~1 cross the bloom threshold.
 * Colors are per theme (STATE_COLORS); the cues are the same in both.
 */
export interface StateStyle {
  glow: number;
  /** Vertical lift in world units (non-color cue). */
  lift: number;
  /** Footprint scale (non-color cue). */
  scale: number;
  label: string;
}

export const STATE_STYLE: Record<VisualState, StateStyle> = {
  idle: { glow: 0, lift: 0, scale: 1, label: "idle" },
  active: { glow: 1.7, lift: 0.35, scale: 1.05, label: "comparing" },
  moving: { glow: 1.5, lift: 0.9, scale: 1.05, label: "moving" },
  special: { glow: 1.9, lift: 0.2, scale: 1.12, label: "pivot / current" },
  // Shrinks noticeably: the size change, not only the hue, separates it from idle.
  visited: { glow: 0.15, lift: -0.04, scale: 0.8, label: "visited" },
  frontier: { glow: 1.1, lift: 0.12, scale: 1, label: "frontier" },
  done: { glow: 0.45, lift: 0, scale: 1, label: "done" },
  rejected: { glow: 0, lift: -0.05, scale: 0.7, label: "discarded" },
};

export const STATE_LIST = Object.keys(STATE_STYLE) as VisualState[];

export type ThemeName = "dark" | "light";

/**
 * Per-theme state colors, same hue family in both. Every value keeps >= 3:1 contrast
 * against every backdrop stop of its theme, family tints included
 * (tests/unit/stage-look.test.ts; docs/specs/stage-look.md §2).
 */
export const STATE_COLORS: Record<ThemeName, Record<VisualState, string>> = {
  dark: {
    idle: "#8794b4",
    active: "#38d6ff",
    moving: "#ffb547",
    special: "#ff5ad9",
    visited: "#7092e6",
    frontier: "#2de0b5",
    done: "#4ade80",
    rejected: "#868d9f",
  },
  light: {
    idle: "#4f5b78",
    active: "#0a7ea6",
    moving: "#b35f00",
    special: "#c0179b",
    visited: "#3a5bb0",
    frontier: "#0a8466",
    done: "#16803c",
    rejected: "#727b8e",
  },
};

export const stateHex = (s: VisualState, theme: ThemeName): string => STATE_COLORS[theme][s];

const colorCache = new Map<string, Color>();
export function stateColor(s: VisualState, theme: ThemeName): Color {
  const key = `${theme}:${s}`;
  let c = colorCache.get(key);
  if (!c) {
    c = new Color(STATE_COLORS[theme][s]);
    colorCache.set(key, c);
  }
  return c;
}

/**
 * The stage's studio cove, as display colors (what lands on screen after tone mapping).
 * wall: top of the back wall · horizon: where floor curves into wall · floor: under the
 * elements · pool: the lit patch behind the elements.
 */
export interface Cove {
  wall: string;
  horizon: string;
  floor: string;
  pool: string;
}

export interface SceneTheme {
  cove: Cove;
  /** How much of the family hue goes into the wall and the pool. */
  tint: { wall: number; pool: number; rim: number };
  text: string;
  dim: string;
  /** Ink for labels printed on a state-colored element. */
  onState: string;
  /** Contact shadow color and strength. */
  shadow: { color: string; opacity: number };
  vignette: number;
  tone: ToneOperator;
  /** Bloom strength by quality; 0 disables the pass. */
  bloom: number;
  /** Multiplier on state glow (emission): dark palettes glow, light ones mostly don't. */
  glow: number;
  light: {
    hemiSky: string;
    hemiGround: string;
    hemi: number;
    key: number;
    rim: number;
    env: number;
  };
}

export const SCENE_THEME: Record<ThemeName, SceneTheme> = {
  dark: {
    cove: { wall: "#0b1020", horizon: "#10172a", floor: "#131b2e", pool: "#18213a" },
    tint: { wall: 0.14, pool: 0.12, rim: 0.55 },
    text: "#e8ecf6",
    dim: "#8792ab",
    onState: "#05070c",
    shadow: { color: "#000000", opacity: 0.8 },
    vignette: 0.42,
    tone: "agx",
    bloom: 0.85,
    glow: 1,
    light: {
      hemiSky: "#c4d0f0",
      hemiGround: "#1a2030",
      hemi: 0.35,
      key: 1.15,
      rim: 0.7,
      env: 0.18,
    },
  },
  light: {
    cove: { wall: "#e2e7ef", horizon: "#eef1f6", floor: "#e9edf4", pool: "#f4f6fa" },
    tint: { wall: 0.08, pool: 0.05, rim: 0.45 },
    text: "#141824",
    dim: "#4a5568",
    onState: "#ffffff",
    shadow: { color: "#2a3450", opacity: 0.7 },
    vignette: 0.1,
    tone: "neutral",
    bloom: 0,
    glow: 0.25,
    light: { hemiSky: "#ffffff", hemiGround: "#b9c2d4", hemi: 0.75, key: 1.6, rim: 0.45, env: 0.5 },
  },
};

/**
 * One pale hue per family. Tints only the cove and the rim light, never an element,
 * so it can't be mistaken for a state color (docs/specs/stage-look.md §4).
 */
export const FAMILY_TINT: Record<Family, string> = {
  sorting: "#6d7cff",
  searching: "#a07cff",
  pathfinding: "#3fb8c9",
  trees: "#7fb38a",
  graphs: "#e07a9a",
  dp: "#d9a85b",
  lists: "#e88a6a",
  hashing: "#c77dd8",
  strings: "#5aa6e8",
  patterns: "#b8b35a",
};
