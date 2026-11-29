import { ArrowCounterClockwiseIcon, PauseIcon, PlayIcon, TrophyIcon } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ALGORITHMS, getModule } from "../algorithms/registry";
import { MAZES } from "../engine/grids";
import { PATTERNS } from "../engine/inputs";
import type { SettingValues } from "../engine/module";
import { tickToT } from "../engine/timeline";
import { t as s } from "../i18n/en";
import { hasWebGL, initialTheme, prefersReducedMotion } from "../lib/webgl";
import { Scene } from "../player/scene/Scene";
import { createPlayerStore, currentStep, PlayerContext, SPEEDS, usePlayer } from "../player/store";
import type { ThemeName } from "../player/theme";

type Kind = "sorting" | "pathfinding";
const DEFAULT_LANES: Record<Kind, string[]> = {
  sorting: ["bubble-sort", "insertion-sort", "merge-sort", "quick-sort"],
  pathfinding: ["bfs", "dfs", "dijkstra", "a-star"],
};
/** Seconds for the slowest racer at 1×. */
const RACE_SECONDS = 24;

function readInitial() {
  const p = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
  const kind: Kind = p.get("kind") === "pathfinding" ? "pathfinding" : "sorting";
  const candidates = ALGORITHMS.filter((m) => m.meta.race === kind).map((m) => m.meta.slug);
  let lanes = (p.get("lanes") ?? "").split(",").filter((x) => candidates.includes(x));
  for (const d of DEFAULT_LANES[kind]) if (lanes.length < 4 && !lanes.includes(d)) lanes.push(d);
  lanes = lanes.slice(0, 4);
  const values: SettingValues = {
    size: Number(p.get("size") ?? 24),
    pattern: p.get("pattern") ?? "random",
    seed: Number(p.get("seed") ?? 7),
    maze: p.get("maze") ?? "maze",
    gsize: p.get("gsize") ?? "medium",
  };
  return { kind, lanes, values };
}

export default function ComparePlayer() {
  const [init] = useState(readInitial);
  const [kind, setKind] = useState<Kind>(init.kind);
  const [lanes, setLanes] = useState<string[]>(init.lanes);
  const [values, setValues] = useState<SettingValues>(init.values);
  const [webgl] = useState(() => hasWebGL());
  const [T, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [theme, setTheme] = useState<ThemeName>(() => initialTheme());

  const candidates = ALGORITHMS.filter((m) => m.meta.race === kind);
  const traces = useMemo(
    () =>
      lanes.map((slug) => {
        const mod = getModule(slug)!;
        const v: SettingValues =
          kind === "sorting"
            ? {
                size: values.size,
                pattern: values.pattern === "custom" ? "random" : values.pattern,
                seed: values.seed,
              }
            : { space: "grid", size: values.gsize, maze: values.maze, seed: values.seed };
        return { slug, title: mod.meta.title, family: mod.meta.family, trace: mod.build(v) };
      }),
    [lanes, values, kind],
  );
  const finals = traces.map((x) => x.trace.steps[x.trace.steps.length - 1].tick);
  const maxTick = Math.max(1, ...finals);
  const ranking = [...finals.map((f, i) => ({ f, i }))].sort((a, b) => a.f - b.f).map((x) => x.i);
  const finishedAll = T >= maxTick;

  const stores = useMemo(
    () =>
      traces.map((x) =>
        createPlayerStore(x.trace, {
          camera: "fixed",
          quality: "medium",
          labels: values.size !== undefined && Number(values.size) <= 24,
          theme,
          reducedMotion: prefersReducedMotion(),
        }),
      ),
    [traces, values.size, theme],
  );
  useEffect(() => {
    const on = (e: Event) => setTheme((e as CustomEvent<ThemeName>).detail);
    window.addEventListener("vdsa:theme", on);
    return () => window.removeEventListener("vdsa:theme", on);
  }, []);

  // Shared operation clock.
  const clock = useRef({ T: 0, playing: false, speed: 1 });
  clock.current.playing = playing;
  clock.current.speed = speed;
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset the clock whenever the racers change
  useEffect(() => {
    clock.current.T = 0;
    setT(0);
    setPlaying(false);
  }, [traces]);
  useEffect(() => {
    let raf = 0;
    let prev = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      const c = clock.current;
      if (c.playing) {
        c.T = Math.min(maxTick, c.T + (dt * c.speed * maxTick) / RACE_SECONDS);
        if (c.T >= maxTick) setPlaying(false);
        setT(c.T);
      }
      traces.forEach((x, i) => {
        stores[i]?.getState().set({ t: tickToT(x.trace, c.T) });
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [traces, stores, maxTick]);

  // URL state.
  useEffect(() => {
    const p = new URLSearchParams({ kind, lanes: lanes.join(",") });
    for (const [k, v] of Object.entries(values)) p.set(k, String(v));
    history.replaceState(null, "", `${location.pathname}?${p}`);
  }, [kind, lanes, values]);

  const switchKind = (k: Kind) => {
    setKind(k);
    setLanes(DEFAULT_LANES[k]);
  };
  const toggleLane = (slug: string) => {
    if (lanes.includes(slug)) {
      if (lanes.length > 2) setLanes(lanes.filter((x) => x !== slug));
    } else if (lanes.length < 4) setLanes([...lanes, slug]);
  };
  const seek = (v: number) => {
    clock.current.T = v;
    setT(v);
  };

  return (
    <div className="compare">
      <div className="compare-controls panel">
        <div className="seg" role="radiogroup" aria-label={s.compare.raceType}>
          {(["sorting", "pathfinding"] as Kind[]).map((k) => (
            <button
              type="button"
              role="radio"
              aria-checked={kind === k}
              key={k}
              className={kind === k ? "on" : ""}
              onClick={() => switchKind(k)}
            >
              {k === "sorting" ? s.compare.sorting : s.compare.pathfinding}
            </button>
          ))}
        </div>
        <div className="lane-picker" role="group" aria-label={s.compare.lanes}>
          {candidates.map((m) => (
            <label key={m.meta.slug} className="check">
              <input
                type="checkbox"
                checked={lanes.includes(m.meta.slug)}
                onChange={() => toggleLane(m.meta.slug)}
                disabled={
                  (lanes.includes(m.meta.slug) && lanes.length <= 2) ||
                  (!lanes.includes(m.meta.slug) && lanes.length >= 4)
                }
              />
              {m.meta.title}
            </label>
          ))}
        </div>
        <div className="fields compact">
          {kind === "sorting" ? (
            <>
              <label className="field">
                <span>
                  Size <b>{values.size}</b>
                </span>
                <input
                  type="range"
                  min={8}
                  max={64}
                  value={Number(values.size)}
                  onChange={(e) => setValues({ ...values, size: Number(e.target.value) })}
                />
              </label>
              <label className="field">
                <span>Input pattern</span>
                <select
                  value={String(values.pattern)}
                  onChange={(e) => setValues({ ...values, pattern: e.target.value })}
                >
                  {PATTERNS.filter((p) => p.value !== "custom").map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <label className="field">
                <span>Walls</span>
                <select
                  value={String(values.maze)}
                  onChange={(e) => setValues({ ...values, maze: e.target.value })}
                >
                  {MAZES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Grid size</span>
                <select
                  value={String(values.gsize)}
                  onChange={(e) => setValues({ ...values, gsize: e.target.value })}
                >
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </label>
            </>
          )}
          <div className="field">
            <span>Seed</span>
            <div className="row">
              <input
                type="number"
                value={Number(values.seed)}
                onChange={(e) =>
                  setValues({ ...values, seed: Math.abs(Number(e.target.value)) % 1_000_000 })
                }
              />
              <button
                type="button"
                onClick={() => setValues({ ...values, seed: Math.floor(Math.random() * 999_999) })}
              >
                New seed
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="transport race-transport">
        <div className="scrubber">
          <input
            type="range"
            min={0}
            max={maxTick}
            step="any"
            value={T}
            aria-label={s.compare.clock}
            onChange={(e) => {
              setPlaying(false);
              seek(Number(e.target.value));
            }}
          />
        </div>
        <div className="buttons">
          <button
            type="button"
            className="primary race-start"
            onClick={() => {
              if (T >= maxTick) seek(0);
              setPlaying(!playing);
            }}
          >
            {playing ? (
              <PauseIcon size={18} weight="fill" aria-hidden="true" />
            ) : (
              <PlayIcon size={18} weight="fill" aria-hidden="true" />
            )}
            <span>{playing ? s.player.pause : s.compare.start}</span>
          </button>
          <button
            type="button"
            className="race-reset"
            onClick={() => {
              setPlaying(false);
              seek(0);
            }}
          >
            <ArrowCounterClockwiseIcon size={16} weight="bold" aria-hidden="true" />
            <span>{s.compare.reset}</span>
          </button>
          <span className="stepcount">
            {Math.round(T)} / {maxTick} {s.compare.ticks}
          </span>
          <span className="spacer" />
          <label className="speed">
            <span>{s.player.speed}</span>
            <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
              {SPEEDS.map((x) => (
                <option key={x} value={x}>
                  {x}×
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {finishedAll && (
        <section className="results panel" aria-label={s.compare.results}>
          <h2>{s.compare.results}</h2>
          <ol>
            {ranking.map((i, k) => (
              <li key={traces[i].slug} className={k === 0 ? "winner" : ""}>
                <span className="place">
                  {k === 0 && <TrophyIcon size={16} weight="fill" aria-hidden="true" />}
                  {s.compare.place(k + 1)}
                </span>
                <a href={`/algorithms/${traces[i].slug}/`}>{traces[i].title}</a>
                <span className="mono">
                  {finals[i]} {s.compare.ticks}
                </span>
                {k > 0 && (
                  <span className="dim">{s.compare.ahead(finals[i] - finals[ranking[0]])}</span>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className={`lanes n${traces.length}`}>
        {traces.map((x, i) => (
          <PlayerContext.Provider key={`${x.slug}-${i}`} value={stores[i]}>
            {/* CSS order (not DOM order) re-sorts by finish, so canvases never remount. */}
            <div
              className="lane panel"
              style={finishedAll ? { order: ranking.indexOf(i) } : undefined}
            >
              <LaneHeader
                title={x.title}
                slug={x.slug}
                place={ranking.indexOf(i) + 1}
                done={T >= finals[i]}
              />
              <div className="viewport lane-view">
                {webgl && (
                  <Scene trace={x.trace} family={x.family} drift={false} captionBand={false} />
                )}
              </div>
              <LaneCaption />
            </div>
          </PlayerContext.Provider>
        ))}
      </div>
    </div>
  );
}

function LaneHeader({
  title,
  slug,
  place,
  done,
}: {
  title: string;
  slug: string;
  place: number;
  done: boolean;
}) {
  const trace = usePlayer((st) => st.trace);
  const idx = usePlayer((st) => currentStep(st.t));
  const step = trace.steps[Math.min(trace.steps.length - 1, idx)];
  const ops = step.ops;
  const keys = (["compares", "swaps", "writes", "visits"] as const).filter((k) => ops[k] > 0);
  return (
    <div className="lane-head">
      <div className="lane-title">
        <a href={`/algorithms/${slug}/`}>{title}</a>
        {done && (
          <span className={`place-pill p${place}`}>
            {place === 1 && <TrophyIcon size={14} weight="fill" aria-hidden="true" />}
            {s.compare.place(place)}
          </span>
        )}
      </div>
      <div className="lane-stats">
        <span>
          <b>{step.tick}</b> {s.compare.ticks}
        </span>
        {keys.map((k) => (
          <span key={k}>
            {ops[k]} {s.compare.ops[k]}
          </span>
        ))}
      </div>
    </div>
  );
}

function LaneCaption() {
  const trace = usePlayer((st) => st.trace);
  const idx = usePlayer((st) => currentStep(st.t));
  const step = trace.steps[Math.min(trace.steps.length - 1, idx)];
  return <p className="lane-caption">{step.caption}</p>;
}
