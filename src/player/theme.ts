import { Color } from "three";
import type { VisualState } from "../engine/types";

/**
 * Shared visual language. Every state has a color AND a non-color cue
 * (lift, scale, glow) so it reads for colorblind learners too.
 * `glow` is HDR emission: only values > ~1 cross the bloom threshold.
 */
export interface StateStyle {
  color: string;
  glow: number;
  /** Vertical lift in world units (non-color cue). */
  lift: number;
  /** Footprint scale (non-color cue). */
  scale: number;
  label: string;
}

export const STATE_STYLE: Record<VisualState, StateStyle> = {
  idle: { color: "#6b7a99", glow: 0, lift: 0, scale: 1, label: "idle" },
  active: { color: "#38d6ff", glow: 1.7, lift: 0.35, scale: 1.05, label: "comparing" },
  moving: { color: "#ffb547", glow: 1.5, lift: 0.9, scale: 1.05, label: "moving" },
  special: { color: "#ff4fd8", glow: 1.9, lift: 0.2, scale: 1.12, label: "pivot / current" },
  // Shrinks noticeably: the size change, not only the hue, separates it from idle.
  visited: { color: "#3f63b8", glow: 0.15, lift: -0.04, scale: 0.8, label: "visited" },
  frontier: { color: "#2de0b5", glow: 1.1, lift: 0.12, scale: 1, label: "frontier" },
  done: { color: "#4ade80", glow: 0.45, lift: 0, scale: 1, label: "done" },
  rejected: { color: "#3b4050", glow: 0, lift: -0.05, scale: 0.7, label: "discarded" },
};

export const STATE_LIST = Object.keys(STATE_STYLE) as VisualState[];

const colorCache = new Map<VisualState, Color>();
export function stateColor(s: VisualState): Color {
  let c = colorCache.get(s);
  if (!c) {
    c = new Color(STATE_STYLE[s].color);
    colorCache.set(s, c);
  }
  return c;
}

export const SCENE_THEME = {
  dark: {
    background: "#06080e",
    fog: "#06080e",
    floor: "#0c1019",
    text: "#e8ecf6",
    dim: "#8792ab",
  },
  light: {
    background: "#e9edf4",
    fog: "#e9edf4",
    floor: "#dfe4ee",
    text: "#141824",
    dim: "#4a5568",
  },
} as const;

export type ThemeName = keyof typeof SCENE_THEME;
