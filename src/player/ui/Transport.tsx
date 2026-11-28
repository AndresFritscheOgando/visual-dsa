import {
  ArrowArcRightIcon,
  CaretDoubleLeftIcon,
  CaretDoubleRightIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CheckIcon,
  LinkSimpleIcon,
  PauseIcon,
  PlayIcon,
} from "@phosphor-icons/react";
import { type ReactNode, useMemo, useState } from "react";
import { nextChapter, prevChapter, stepOverTarget } from "../../engine/timeline";
import { t as s } from "../../i18n/en";
import { currentStep, SPEEDS, usePlayer, usePlayerStore } from "../store";

export const ICON = { size: 18, weight: "bold" } as const;

/** Icon button with a visible tooltip and a real accessible name. */
export function IconButton({
  label,
  hint,
  onClick,
  className,
  children,
}: {
  label: string;
  hint?: string;
  onClick(): void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={onClick}
      aria-label={label}
      title={hint ? `${label} (${hint})` : label}
    >
      {children}
    </button>
  );
}

export function Transport({ onShare, extra }: { onShare?: () => string; extra?: ReactNode }) {
  const store = usePlayerStore();
  const playing = usePlayer((st) => st.playing);
  const speed = usePlayer((st) => st.speed);
  const trace = usePlayer((st) => st.trace);
  const t = usePlayer((st) => st.t);
  const last = trace.steps.length - 1;
  const idx = currentStep(t);
  const [copied, setCopied] = useState(false);

  // Top-level chapters for the scrubber: the shallowest phase depth (plus one level when sparse).
  const { markers, top } = useMemo(() => {
    if (last <= 0 || trace.phases.length === 0) return { markers: [], top: [] };
    const minDepth = Math.min(...trace.phases.map((p) => p.depth));
    const top = trace.phases.filter((p) => p.depth === minDepth).sort((a, b) => a.start - b.start);
    let list = trace.phases.filter((p) => p.depth <= minDepth + 1);
    if (list.length > 60) list = top;
    if (list.length > 60) list = list.filter((_, i) => i % Math.ceil(list.length / 60) === 0);
    return { markers: list, top };
  }, [trace, last]);

  let chapterNo = -1;
  for (let i = 0; i < top.length; i++) if (top[i].start <= idx) chapterNo = i;
  const chapter = chapterNo >= 0 ? top[chapterNo] : null;

  const go = (target: number) => {
    store.getState().set({ playing: false });
    store.getState().seek(target);
  };
  const share = async () => {
    if (!onShare) return;
    try {
      await navigator.clipboard.writeText(onShare());
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="transport">
      <div className="scrubber">
        <input
          type="range"
          min={0}
          max={Math.max(1, last)}
          step="any"
          value={t}
          aria-label={s.player.timeline}
          aria-valuetext={s.player.step_of(idx + 1, last + 1)}
          onChange={(e) => go(Number(e.target.value))}
        />
        {/* Mouse shortcut only; keyboard users have [ and ] plus the chapter buttons. */}
        <div className="chapters" aria-hidden="true">
          {markers.map((p) => (
            <button
              type="button"
              key={`${p.start}-${p.depth}`}
              className={`chapter d${Math.min(1, p.depth - (markers[0]?.depth ?? 0))}${
                p.start <= idx && idx <= p.end ? " on" : ""
              }`}
              style={{ left: `${(p.start / Math.max(1, last)) * 100}%` }}
              title={p.label}
              tabIndex={-1}
              onClick={() => go(p.start)}
            />
          ))}
        </div>
      </div>
      <div className="buttons">
        <IconButton
          label={s.player.prevChapter}
          hint="["
          onClick={() => go(prevChapter(trace, idx))}
        >
          <CaretDoubleLeftIcon {...ICON} />
        </IconButton>
        <IconButton label={s.player.stepBack} hint="←" onClick={() => go(Math.ceil(t) - 1)}>
          <CaretLeftIcon {...ICON} />
        </IconButton>
        <IconButton
          className="primary"
          label={playing ? s.player.pause : s.player.play}
          hint="Space"
          onClick={() => store.getState().setPlaying(!playing)}
        >
          {playing ? <PauseIcon size={18} weight="fill" /> : <PlayIcon size={18} weight="fill" />}
        </IconButton>
        <IconButton label={s.player.step} hint="→" onClick={() => go(Math.floor(t) + 1)}>
          <CaretRightIcon {...ICON} />
        </IconButton>
        <IconButton
          label={s.player.stepOver}
          hint="Shift →"
          onClick={() => go(stepOverTarget(trace, idx))}
        >
          <ArrowArcRightIcon {...ICON} />
        </IconButton>
        <IconButton
          label={s.player.nextChapter}
          hint="]"
          onClick={() => go(nextChapter(trace, idx))}
        >
          <CaretDoubleRightIcon {...ICON} />
        </IconButton>
        <span className="stepcount">
          <span>{s.player.step_of(idx + 1, last + 1)}</span>
          {chapter && (
            <span className="chapter-name" title={chapter.label}>
              {chapterNo + 1}/{top.length} {chapter.label}
            </span>
          )}
        </span>
        <span className="spacer" />
        <label className="speed">
          <span>{s.player.speed}</span>
          <select
            value={speed}
            onChange={(e) => store.getState().set({ speed: Number(e.target.value) })}
          >
            {SPEEDS.map((x) => (
              <option key={x} value={x}>
                {x}×
              </option>
            ))}
          </select>
        </label>
        {onShare && (
          <IconButton
            label={copied ? s.player.copied : s.player.copyLink}
            onClick={share}
            className={copied ? "share done" : "share"}
          >
            {copied ? <CheckIcon {...ICON} /> : <LinkSimpleIcon {...ICON} />}
          </IconButton>
        )}
        {extra}
      </div>
    </div>
  );
}
