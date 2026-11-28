import type { AnyTrace, Phase } from "./types";

export function lastIndex(trace: AnyTrace): number {
  return Math.max(0, trace.steps.length - 1);
}

/** Innermost phase containing step `i`. */
export function phaseAt(trace: AnyTrace, i: number): Phase | null {
  let best: Phase | null = null;
  for (const p of trace.phases) {
    if (p.start <= i && i <= p.end && (!best || p.depth >= best.depth)) best = p;
  }
  return best;
}

/** Step over: jump to the step after the innermost unfinished phase. */
export function stepOverTarget(trace: AnyTrace, i: number): number {
  let target = i + 1;
  let depth = -1;
  for (const p of trace.phases) {
    if (p.start <= i && i < p.end && p.depth > depth) {
      depth = p.depth;
      target = p.end + 1;
    }
  }
  return Math.min(lastIndex(trace), target);
}

export function nextChapter(trace: AnyTrace, i: number): number {
  let best = Number.POSITIVE_INFINITY;
  for (const p of trace.phases) if (p.start > i && p.start < best) best = p.start;
  return Number.isFinite(best) ? best : lastIndex(trace);
}

export function prevChapter(trace: AnyTrace, i: number): number {
  let best = -1;
  for (const p of trace.phases) if (p.start < i && p.start > best) best = p.start;
  return Math.max(0, best);
}

/** Fractional step position for a shared operation clock value. */
export function tickToT(trace: AnyTrace, tick: number): number {
  const s = trace.steps;
  if (s.length === 0) return 0;
  if (tick <= s[0].tick) return 0;
  const last = s.length - 1;
  if (tick >= s[last].tick) return last;
  let lo = 0;
  let hi = last;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (s[mid].tick <= tick) lo = mid;
    else hi = mid - 1;
  }
  const a = s[lo].tick;
  const b = s[lo + 1].tick;
  return lo + (b > a ? (tick - a) / (b - a) : 0);
}

/** Smooth interpolation weight for the fractional part of t. */
export function ease(f: number): number {
  const x = Math.min(1, Math.max(0, f));
  return x * x * (3 - 2 * x);
}
