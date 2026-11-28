import { phaseAt } from "../../engine/timeline";
import { t as s } from "../../i18n/en";
import { currentStep, usePlayer } from "../store";

/** Subtitle-style caption + phase label, overlaid on the scene. */
export function Captions() {
  const trace = usePlayer((st) => st.trace);
  const idx = usePlayer((st) => currentStep(st.t));
  const speed = usePlayer((st) => st.speed);
  const playing = usePlayer((st) => st.playing);
  const step = trace.steps[idx];
  const phase = phaseAt(trace, idx);
  const fast = playing && speed >= 4;
  const main = fast && phase ? phase.label : step?.caption;
  return (
    <div className="captions">
      {phase && <div className="phase-label">{phase.label}</div>}
      <p className="caption" aria-live={playing ? "off" : "polite"}>
        {main}
      </p>
    </div>
  );
}

export function Counters() {
  const trace = usePlayer((st) => st.trace);
  const idx = usePlayer((st) => currentStep(st.t));
  const ops = trace.steps[idx]?.ops;
  if (!ops) return null;
  const keys = (["compares", "swaps", "writes", "visits"] as const).filter(
    (k) => trace.steps[trace.steps.length - 1].ops[k] > 0,
  );
  return (
    <div className="counters">
      {keys.map((k) => (
        <div key={k}>
          <b>{ops[k]}</b>
          <span>{s.player.counters[k]}</span>
        </div>
      ))}
    </div>
  );
}
