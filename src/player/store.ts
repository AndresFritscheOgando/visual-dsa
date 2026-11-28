import { createContext, useContext } from "react";
import { createStore, type StoreApi, useStore } from "zustand";
import type { LanguageId } from "../engine/code";
import type { AnyTrace } from "../engine/types";
import type { ThemeName } from "./theme";

export type CameraMode = "fixed" | "orbit" | "cinematic";
export type Quality = "low" | "medium" | "high";

export interface PlayerState {
  trace: AnyTrace;
  /** Fractional step position. */
  t: number;
  playing: boolean;
  speed: number;
  camera: CameraMode;
  quality: Quality;
  /** Set when quality was lowered automatically, so the UI can say so and offer undo. */
  qualityNotice: { from: Quality; to: Quality } | null;
  /** The user chose quality explicitly: never auto-downgrade it again. */
  qualityLocked: boolean;
  labels: boolean;
  theme: ThemeName;
  lang: LanguageId;
  reducedMotion: boolean;
  /** Debug pass toggles from ?debug= (visual validation). */
  debug: { nopost: boolean; nobloom: boolean; nodof: boolean };
  setTrace(trace: AnyTrace): void;
  seek(t: number): void;
  setPlaying(p: boolean): void;
  set(partial: Partial<PlayerState>): void;
  /** Performance monitor hook: lower quality one notch unless the user locked it. */
  autoDowngrade(): void;
}

const DOWNGRADE: Record<Quality, Quality> = { high: "medium", medium: "low", low: "low" };

export const SPEEDS = [0.25, 0.5, 1, 2, 4, 8];
/** Steps per second at 1× speed. */
export const BASE_RATE = 2.2;

export function createPlayerStore(
  trace: AnyTrace,
  init: Partial<PlayerState> = {},
): StoreApi<PlayerState> {
  return createStore<PlayerState>((set, get) => ({
    trace,
    t: 0,
    playing: false,
    speed: 1,
    camera: "cinematic",
    quality: "high",
    qualityNotice: null,
    qualityLocked: false,
    labels: true,
    theme: "dark",
    lang: "pseudo",
    reducedMotion: false,
    debug: { nopost: false, nobloom: false, nodof: false },
    ...init,
    setTrace(next) {
      set({ trace: next, t: 0, playing: false });
    },
    seek(t) {
      const last = Math.max(0, get().trace.steps.length - 1);
      set({ t: Math.min(last, Math.max(0, t)) });
    },
    setPlaying(p) {
      const { t, trace: tr } = get();
      const last = tr.steps.length - 1;
      if (p && t >= last) set({ t: 0, playing: true });
      else set({ playing: p });
    },
    set(partial) {
      set(partial);
    },
    autoDowngrade() {
      const { quality, qualityLocked } = get();
      const to = DOWNGRADE[quality];
      if (qualityLocked || to === quality) return;
      set({ quality: to, qualityNotice: { from: quality, to } });
    },
  }));
}

export const PlayerContext = createContext<StoreApi<PlayerState> | null>(null);

export function usePlayerStore(): StoreApi<PlayerState> {
  const s = useContext(PlayerContext);
  if (!s) throw new Error("PlayerContext missing");
  return s;
}

export function usePlayer<T>(selector: (s: PlayerState) => T): T {
  return useStore(usePlayerStore(), selector);
}

/** Index of the step whose action is currently shown (transition k-1 → k shows step k). */
export function currentStep(t: number): number {
  return Math.max(0, Math.ceil(t - 1e-6));
}
