import { CheckCircleIcon, CircleIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";
import { getModule } from "../algorithms/registry";
import { LANGUAGES, type LanguageId } from "../engine/code";
import { coerceValues, type GridInput, isVisible, type SettingValues } from "../engine/module";
import { type AnyTrace, CELL, type GridSnapshot, type GridStatic } from "../engine/types";
import { t as s } from "../i18n/en";
import { markVisited, readProgress, setCompleted } from "../lib/progress";
import { buildQuery, decodeGrid, encodeGrid, readQuery, VIEW_KEYS } from "../lib/urlState";
import { hasWebGL, initialTheme, prefersReducedMotion } from "../lib/webgl";
import { GridEditContext } from "./gridEdit";
import { useKeyboard, usePlayback, useSeekLinks } from "./hooks";
import { Scene } from "./scene/Scene";
import {
  type CameraMode,
  createPlayerStore,
  currentStep,
  PlayerContext,
  type PlayerState,
  type Quality,
  SPEEDS,
} from "./store";
import type { ThemeName } from "./theme";
import { Captions, Counters } from "./ui/Captions";
import { CallStack, type CodeFiles, CodePanel } from "./ui/CodePanel";
import { Legend } from "./ui/Legend";
import { QualityNotice } from "./ui/QualityNotice";
import { SettingsPanel } from "./ui/SettingsPanel";
import { StepLog } from "./ui/StepLog";
import { Transport } from "./ui/Transport";

export interface PlayerProps {
  slug: string;
  code: CodeFiles;
  thumb?: string;
  /** Canvas-only autoplaying loop (thumbnails, embeds). */
  embed?: boolean;
}

const CAMERAS: CameraMode[] = ["fixed", "orbit", "cinematic"];
const QUALITIES: Quality[] = ["low", "medium", "high"];

export function initialView(query: Record<string, string>): Partial<PlayerState> {
  const reduced = prefersReducedMotion();
  const cam = query[VIEW_KEYS.camera] as CameraMode;
  const q = query[VIEW_KEYS.quality] as Quality;
  const x = Number(query[VIEW_KEYS.speed]);
  const lang = query[VIEW_KEYS.lang] as LanguageId;
  const dbg = (query.debug ?? "").split(",");
  return {
    camera: CAMERAS.includes(cam) ? cam : reduced ? "fixed" : "cinematic",
    quality: QUALITIES.includes(q) ? q : "high",
    // A quality in the URL was chosen on purpose by whoever shared it.
    qualityLocked: QUALITIES.includes(q),
    speed: SPEEDS.includes(x) ? x : 1,
    lang: LANGUAGES.some((l) => l.id === lang) ? lang : "pseudo",
    theme: initialTheme(),
    reducedMotion: reduced,
    debug: {
      nopost: dbg.includes("nopost"),
      nobloom: dbg.includes("nobloom"),
      nodof: dbg.includes("nodof"),
    },
  };
}

export function gridFromTrace(trace: AnyTrace): GridInput | undefined {
  if (trace.stage !== "grid") return undefined;
  const st = trace.static as GridStatic;
  const cells = (trace.steps[0].state as GridSnapshot).cells;
  const walls = new Uint8Array(st.rows * st.cols);
  cells.forEach((c, i) => {
    walls[i] = c === CELL.wall ? 1 : 0;
  });
  return { rows: st.rows, cols: st.cols, walls, start: st.start, goal: st.goal };
}

export default function Player({ slug, code, thumb, embed: embedProp = false }: PlayerProps) {
  const mod = getModule(slug);
  if (!mod) throw new Error(`Unknown algorithm ${slug}`);
  const query = useMemo(readQuery, []);
  const embed = embedProp || query.embed === "1";
  const [values, setValues] = useState<SettingValues>(() => coerceValues(mod.settings, query));
  const [grid, setGrid] = useState<GridInput | undefined>(() =>
    query[VIEW_KEYS.grid] ? decodeGrid(query[VIEW_KEYS.grid]) : undefined,
  );
  const [editing, setEditing] = useState(false);
  const [webgl] = useState(() => hasWebGL());
  const trace = useMemo(() => mod.build(values, { grid }), [mod, values, grid]);

  // Created once; later trace changes go through setTrace.
  const [store] = useState(() => {
    const st = createPlayerStore(trace, {
      ...initialView(query),
      ...(embed
        ? { playing: true, speed: SPEEDS.includes(Number(query.x)) ? Number(query.x) : 2 }
        : {}),
    });
    const s0 = Number(query[VIEW_KEYS.step]);
    if (Number.isFinite(s0) && s0 > 0) st.getState().seek(s0);
    return st;
  });

  const firstTrace = useRef(trace);
  useEffect(() => {
    if (trace !== firstTrace.current) {
      firstTrace.current = trace;
      store.getState().setTrace(trace);
    }
  }, [trace, store]);

  // Theme changes from the site header.
  useEffect(() => {
    const on = (e: Event) => store.getState().set({ theme: (e as CustomEvent<ThemeName>).detail });
    window.addEventListener("vdsa:theme", on);
    return () => window.removeEventListener("vdsa:theme", on);
  }, [store]);

  // Progress: visited on open, completed when the end is reached.
  useEffect(() => {
    if (embed) return;
    markVisited(slug);
    return store.subscribe((st) => {
      if (
        st.t >= st.trace.steps.length - 1 &&
        st.trace.steps.length > 1 &&
        !readProgress()[slug]?.completed
      ) {
        setCompleted(slug, true);
      }
    });
  }, [slug, store, embed]);

  usePlayback(store, { loop: embed });
  useKeyboard(store);
  const root = useRef<HTMLDivElement>(null);
  const anchor = useCallback(() => root.current, []);
  useSeekLinks(store, anchor);
  // Effects run in order, so this one runs after the keyboard and seek-link listeners are
  // attached. The canvas can appear before that on a slow device; tests wait for this mark.
  useEffect(() => {
    root.current?.setAttribute("data-ready", "");
  }, []);

  // URL state (shareable runs).
  const camera = useStore(store, (st) => st.camera);
  const quality = useStore(store, (st) => st.quality);
  const qualityLocked = useStore(store, (st) => st.qualityLocked);
  const speed = useStore(store, (st) => st.speed);
  const lang = useStore(store, (st) => st.lang);
  const viewParams = useCallback(
    (step?: number) => ({
      [VIEW_KEYS.camera]: camera,
      // Automatic downgrades are about this device, not the run: don't share them.
      [VIEW_KEYS.quality]: qualityLocked && quality !== "high" ? quality : undefined,
      [VIEW_KEYS.speed]: speed === 1 ? undefined : speed,
      [VIEW_KEYS.lang]: lang === "pseudo" ? undefined : lang,
      [VIEW_KEYS.grid]: grid ? encodeGrid(grid) : undefined,
      [VIEW_KEYS.step]: step,
    }),
    [camera, quality, qualityLocked, speed, lang, grid],
  );
  useEffect(() => {
    if (embed) return;
    const qs = buildQuery(visibleValues(mod.settings, values), viewParams());
    window.history.replaceState(null, "", `${window.location.pathname}?${qs}`);
  }, [values, viewParams, embed, mod]);
  const share = () => {
    const step = currentStep(store.getState().t);
    return `${window.location.origin}${window.location.pathname}?${buildQuery(visibleValues(mod.settings, values), viewParams(step))}`;
  };

  const gridEdit = useMemo(
    () => ({
      editing,
      commit: (g: GridInput) => setGrid({ ...g, walls: new Uint8Array(g.walls) }),
    }),
    [editing],
  );
  const toggleEdit = () => {
    store.getState().set({ playing: false });
    store.getState().seek(0);
    if (!editing) store.getState().set({ camera: "fixed" });
    setEditing(!editing);
  };
  const clearGrid = () => {
    const g = gridFromTrace(trace);
    if (g) setGrid({ ...g, walls: new Uint8Array(g.walls.length) });
  };

  if (embed) {
    return (
      <PlayerContext.Provider value={store}>
        <div className="player embed">
          <div className="viewport">
            {webgl && <Scene trace={trace} family={mod.meta.family} captionBand={false} />}
          </div>
        </div>
      </PlayerContext.Provider>
    );
  }

  return (
    <PlayerContext.Provider value={store}>
      <div className="player" ref={root}>
        <div className="stage-col">
          <div className={`viewport${editing ? " editing" : ""}`}>
            {webgl ? (
              <GridEditContext.Provider value={gridEdit}>
                <Scene trace={trace} family={mod.meta.family} />
              </GridEditContext.Provider>
            ) : (
              <div className="fallback">
                {thumb && (
                  <video
                    src={thumb}
                    poster={thumb.replace(/\.webm$/, ".jpg")}
                    autoPlay={!prefersReducedMotion()}
                    muted
                    loop
                    playsInline
                    tabIndex={-1}
                    aria-hidden="true"
                  />
                )}
                <p>{s.player.noWebgl}</p>
              </div>
            )}
            <Captions />
            <Counters />
            <QualityNotice />
          </div>
          <Transport onShare={share} extra={<ProgressToggle slug={slug} />} />
          <div className="under-transport">
            <Legend />
            <dl className="shortcuts" aria-label={s.player.shortcutsLabel}>
              {s.player.shortcuts.map(([k, v]) => (
                <div key={k}>
                  <dt>
                    <kbd>{k}</kbd>
                  </dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <aside className="side-col">
          <CodePanel code={code} />
          <CallStack />
        </aside>
        <div className="bottom-row">
          <SettingsPanel
            defs={mod.settings}
            values={values}
            onChange={(v) => setValues(v)}
            grid={
              trace.stage === "grid"
                ? {
                    editing,
                    onToggle: toggleEdit,
                    onClear: clearGrid,
                    onReset: () => setGrid(undefined),
                    custom: !!grid,
                  }
                : undefined
            }
          />
          <StepLog full={!webgl} />
        </div>
      </div>
    </PlayerContext.Provider>
  );
}

function ProgressToggle({ slug }: { slug: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const read = () => setDone(!!readProgress()[slug]?.completed);
    read();
    window.addEventListener("vdsa:progress", read);
    return () => window.removeEventListener("vdsa:progress", read);
  }, [slug]);
  return (
    <button
      type="button"
      className={`progress-toggle${done ? " done" : ""}`}
      onClick={() => setCompleted(slug, !done)}
      title={done ? s.progress.unmark : s.progress.markComplete}
    >
      {done ? (
        <CheckCircleIcon size={18} weight="fill" aria-hidden="true" />
      ) : (
        <CircleIcon size={18} weight="bold" aria-hidden="true" />
      )}
      <span>{done ? s.progress.completed : s.progress.markComplete}</span>
    </button>
  );
}

function visibleValues(
  defs: import("../engine/module").SettingDef[],
  values: SettingValues,
): SettingValues {
  const out: SettingValues = {};
  for (const d of defs) if (isVisible(d, values)) out[d.key] = values[d.key];
  return out;
}
