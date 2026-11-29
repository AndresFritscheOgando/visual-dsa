import { useEffect, useRef } from "react";
import { clampChoices, isVisible, type SettingDef, type SettingValues } from "../../engine/module";
import { t as s } from "../../i18n/en";
import { type CameraMode, type Quality, usePlayer, usePlayerStore } from "../store";

export interface GridEditProps {
  editing: boolean;
  onToggle(): void;
  onClear(): void;
  onReset(): void;
  custom: boolean;
}

export function SettingsPanel({
  defs,
  values,
  onChange,
  grid,
}: {
  defs: SettingDef[];
  values: SettingValues;
  onChange(v: SettingValues): void;
  grid?: GridEditProps;
}) {
  const update = (key: string, v: string | number) =>
    onChange(clampChoices(defs, { ...values, [key]: v }));
  return (
    <section className="panel settings-panel" aria-label={s.settings.algorithm}>
      <h3>{s.settings.algorithm}</h3>
      <div className="fields">
        {defs
          .filter((d) => isVisible(d, values))
          .map((d) => (
            <Field
              key={d.key}
              def={d}
              value={values[d.key]}
              values={values}
              onChange={(v) => update(d.key, v)}
            />
          ))}
      </div>
      {grid && (
        <div className="grid-edit">
          <button
            type="button"
            className={grid.editing ? "primary" : ""}
            aria-pressed={grid.editing}
            onClick={grid.onToggle}
          >
            {s.settings.editGrid}
          </button>
          <button type="button" onClick={grid.onClear}>
            {s.settings.clearGrid}
          </button>
          {grid.custom && (
            <button type="button" onClick={grid.onReset}>
              {s.settings.resetGrid}
            </button>
          )}
          {grid.editing && <p className="dim hint">{s.settings.editGridHint}</p>}
        </div>
      )}
      <ViewSettings />
    </section>
  );
}

function Field({
  def,
  value,
  values,
  onChange,
}: {
  def: SettingDef;
  value: string | number | undefined;
  values: SettingValues;
  onChange(v: string | number): void;
}) {
  const id = `set-${def.key}`;
  if (def.kind === "int" && def.choices) {
    const labels = def.choices(values);
    const other = def.distinctFrom ? Number(values[def.distinctFrom]) : -1;
    return (
      <label htmlFor={id} className="field">
        <span>{def.label}</span>
        <select id={id} value={Number(value)} onChange={(e) => onChange(Number(e.target.value))}>
          {labels.map((l, i) => (
            <option key={l} value={i} disabled={i === other}>
              {l}
            </option>
          ))}
        </select>
      </label>
    );
  }
  if (def.kind === "int") {
    return (
      <label htmlFor={id} className="field">
        <span>
          {def.label} <b>{value}</b>
        </span>
        <input
          id={id}
          type="range"
          min={def.min}
          max={def.max}
          value={Number(value)}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      </label>
    );
  }
  if (def.kind === "select") {
    return (
      <label htmlFor={id} className="field">
        <span>{def.label}</span>
        <select id={id} value={String(value)} onChange={(e) => onChange(e.target.value)}>
          {def.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    );
  }
  if (def.kind === "seed") {
    return (
      <div className="field">
        <label htmlFor={id}>{def.label}</label>
        <div className="row">
          <input
            id={id}
            type="number"
            value={Number(value)}
            onChange={(e) =>
              onChange(Math.abs(Number.parseInt(e.target.value || "0", 10)) % 1_000_000)
            }
          />
          <button type="button" onClick={() => onChange(Math.floor(Math.random() * 999_999))}>
            {s.settings.randomize}
          </button>
        </div>
      </div>
    );
  }
  return <TextField id={id} def={def} value={String(value ?? "")} onChange={onChange} />;
}

function TextField({
  id,
  def,
  value,
  onChange,
}: {
  id: string;
  def: Extract<SettingDef, { kind: "text" }>;
  value: string;
  onChange(v: string): void;
}) {
  // Uncontrolled on purpose: the DOM owns what the user is typing. A controlled input can be
  // reset to its last rendered value between a keystroke and Enter while the page is busy
  // (the 3D scene is loading), so Enter would commit the old text.
  const input = useRef<HTMLInputElement>(null);
  // Sync only when the committed value really changes (e.g. a new seed), never on mount:
  // a late mount effect would overwrite what the user has already typed.
  const committed = useRef(value);
  useEffect(() => {
    if (committed.current === value) return;
    committed.current = value;
    if (input.current) input.current.value = value;
  }, [value]);
  const commit = () => onChange(input.current?.value ?? value);
  return (
    <div className="field">
      <label htmlFor={id}>{def.label}</label>
      <div className="row">
        <input
          ref={input}
          id={id}
          type="text"
          defaultValue={value}
          placeholder={def.placeholder}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
          }}
          onBlur={commit}
        />
        <button type="button" onClick={commit}>
          {s.settings.apply}
        </button>
      </div>
      {def.help && <small className="dim">{def.help}</small>}
    </div>
  );
}

export function ViewSettings() {
  const store = usePlayerStore();
  const camera = usePlayer((st) => st.camera);
  const quality = usePlayer((st) => st.quality);
  const labels = usePlayer((st) => st.labels);
  const reduced = usePlayer((st) => st.reducedMotion);
  return (
    <>
      <h3>{s.settings.view}</h3>
      <div className="fields">
        <div className="field">
          <span id="lbl-camera">{s.settings.camera}</span>
          <div className="seg" role="radiogroup" aria-labelledby="lbl-camera">
            {(["fixed", "orbit", "cinematic"] as CameraMode[]).map((m) => (
              <button
                type="button"
                role="radio"
                aria-checked={camera === m}
                key={m}
                className={camera === m ? "on" : ""}
                disabled={m === "cinematic" && reduced}
                onClick={() => store.getState().set({ camera: m })}
              >
                {s.settings.cameraModes[m]}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span id="lbl-quality">{s.settings.quality}</span>
          <div className="seg" role="radiogroup" aria-labelledby="lbl-quality">
            {(["low", "medium", "high"] as Quality[]).map((q) => (
              <button
                type="button"
                role="radio"
                aria-checked={quality === q}
                key={q}
                className={quality === q ? "on" : ""}
                // An explicit choice is respected: no more automatic downgrades.
                onClick={() =>
                  store.getState().set({ quality: q, qualityLocked: true, qualityNotice: null })
                }
              >
                {s.settings.qualities[q]}
              </button>
            ))}
          </div>
        </div>
        <label className="field check">
          <input
            type="checkbox"
            checked={labels}
            onChange={(e) => store.getState().set({ labels: e.target.checked })}
          />
          <span>{s.settings.labels}</span>
        </label>
      </div>
    </>
  );
}
