import { useEffect, useRef } from "react";
import { t as s } from "../../i18n/en";
import { currentStep, usePlayer, usePlayerStore } from "../store";

const WINDOW = 40;

/** Clickable list of captions around the current step (also the no-WebGL fallback). */
export function StepLog({ full = false }: { full?: boolean }) {
  const store = usePlayerStore();
  const trace = usePlayer((st) => st.trace);
  const idx = usePlayer((st) => currentStep(st.t));
  const box = useRef<HTMLOListElement>(null);
  const from = full ? 0 : Math.max(0, idx - WINDOW);
  const to = full ? trace.steps.length : Math.min(trace.steps.length, idx + WINDOW);

  // biome-ignore lint/correctness/useExhaustiveDependencies: re-run to follow the current step
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>("li.on");
    const c = box.current;
    if (el && c) c.scrollTop = el.offsetTop - c.clientHeight / 2;
  }, [idx]);

  return (
    <section className="panel log-panel" aria-label={s.player.log}>
      <h3>{s.player.log}</h3>
      <ol ref={box} start={from + 1}>
        {trace.steps.slice(from, to).map((st, k) => {
          const i = from + k;
          return (
            <li key={i} className={i === idx ? "on" : i < idx ? "past" : ""}>
              <button
                type="button"
                onClick={() => {
                  store.getState().set({ playing: false });
                  store.getState().seek(i);
                }}
              >
                {st.caption}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
