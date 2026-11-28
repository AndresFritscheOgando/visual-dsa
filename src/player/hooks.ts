import { useEffect } from "react";
import type { StoreApi } from "zustand";
import { nextChapter, prevChapter, stepOverTarget } from "../engine/timeline";
import type { AnyTrace } from "../engine/types";
import { BASE_RATE, currentStep, type PlayerState } from "./store";

const phaseStarts = new WeakMap<AnyTrace, Set<number>>();
function startsOf(trace: AnyTrace): Set<number> {
  let s = phaseStarts.get(trace);
  if (!s) {
    s = new Set(trace.phases.map((p) => p.start));
    phaseStarts.set(trace, s);
  }
  return s;
}

/**
 * Advances `t` while playing, in real seconds (clamped delta). Cinematic pacing
 * slows down on the first step of each phase. Calls `onEnd` at the last step.
 */
export function usePlayback(
  store: StoreApi<PlayerState>,
  { onEnd, loop = false }: { onEnd?: () => void; loop?: boolean } = {},
) {
  useEffect(() => {
    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      const s = store.getState();
      if (s.playing) {
        const last = s.trace.steps.length - 1;
        let rate = BASE_RATE * s.speed;
        if (s.camera === "cinematic" && !s.reducedMotion && s.speed <= 2) {
          if (startsOf(s.trace).has(Math.floor(s.t) + 1)) rate *= 0.55;
        }
        const t = s.t + dt * rate;
        if (t >= last) {
          if (loop) s.set({ t: 0 });
          else s.set({ t: last, playing: false });
          onEnd?.();
        } else {
          s.set({ t });
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [store, onEnd, loop]);
}

export function useKeyboard(store: StoreApi<PlayerState>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA")) {
        if (!(el instanceof HTMLInputElement && el.type === "range")) return;
      }
      const s = store.getState();
      const idx = currentStep(s.t);
      const go = (t: number) => {
        e.preventDefault();
        s.set({ playing: false });
        s.seek(t);
      };
      if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        s.setPlaying(!s.playing);
      } else if (e.key === "ArrowRight" && e.shiftKey) go(stepOverTarget(s.trace, idx));
      else if (e.key === "ArrowRight") go(Math.floor(s.t) + 1);
      else if (e.key === "ArrowLeft") go(Math.ceil(s.t) - 1);
      else if (e.key === "]") go(nextChapter(s.trace, idx));
      else if (e.key === "[") go(prevChapter(s.trace, idx));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [store]);
}

/** `<a data-seek="phase:3">` / `data-seek="step:10"` links in the explanation content. */
export function useSeekLinks(store: StoreApi<PlayerState>, anchor: () => HTMLElement | null) {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-seek]");
      if (!a) return;
      e.preventDefault();
      const [kind, num] = (a.dataset.seek ?? "").split(":");
      const n = Number(num);
      const s = store.getState();
      if (!Number.isFinite(n)) return;
      if (kind === "phase") {
        const sorted = [...s.trace.phases].sort((x, y) => x.start - y.start);
        const p = sorted[Math.min(sorted.length - 1, Math.max(0, n))];
        if (p) s.seek(p.start);
      } else if (kind === "end") {
        s.seek(s.trace.steps.length - 1);
      } else {
        s.seek(n);
      }
      s.set({ playing: false });
      anchor()?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [store, anchor]);
}
