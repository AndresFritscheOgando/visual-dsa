import type { OpCounts, Phase, StageKind, Step, Trace } from "./types";

type OpKey = keyof OpCounts;

export interface EmitOptions {
  kind: string;
  anchor: string;
  caption: string;
  /** Operation counters to increment for this step. */
  ops?: Partial<OpCounts>;
  focus?: number[];
}

/**
 * Accumulates steps and phases. The algorithm code calls `emit` with the
 * current snapshot; phases are opened/closed around logical chunks.
 */
export class TraceBuilder<S, St> {
  private steps: Step<S>[] = [];
  private phases: Phase[] = [];
  private open: { label: string; start: number; depth: number }[] = [];
  private ops: OpCounts = { compares: 0, swaps: 0, writes: 0, visits: 0 };
  private stack: string[] = [];

  constructor(
    private stage: StageKind,
    private staticData: St,
  ) {}

  push(frame: string): void {
    this.stack.push(frame);
  }

  pop(): void {
    this.stack.pop();
  }

  beginPhase(label: string): void {
    this.open.push({ label, start: this.steps.length, depth: this.open.length });
  }

  endPhase(): void {
    const p = this.open.pop();
    if (!p) throw new Error("endPhase without beginPhase");
    const end = this.steps.length - 1;
    if (end >= p.start) this.phases.push({ label: p.label, start: p.start, end, depth: p.depth });
  }

  /** Run `fn` inside a phase. */
  phase<T>(label: string, fn: () => T): T {
    this.beginPhase(label);
    try {
      return fn();
    } finally {
      this.endPhase();
    }
  }

  emit(state: S, o: EmitOptions): void {
    if (o.ops) {
      for (const k of Object.keys(o.ops) as OpKey[]) this.ops[k] += o.ops[k] ?? 0;
    }
    const tick = this.ops.compares + this.ops.swaps + this.ops.writes + this.ops.visits;
    this.steps.push({
      kind: o.kind,
      anchor: o.anchor,
      caption: o.caption,
      state,
      ops: { ...this.ops },
      tick,
      stack: [...this.stack],
      focus: o.focus ?? [],
    });
  }

  get length(): number {
    return this.steps.length;
  }

  build(result: string): Trace<S, St> {
    while (this.open.length) this.endPhase();
    this.phases.sort((a, b) => a.start - b.start || a.depth - b.depth);
    return {
      stage: this.stage,
      static: this.staticData,
      steps: this.steps,
      phases: this.phases,
      result,
    };
  }
}
