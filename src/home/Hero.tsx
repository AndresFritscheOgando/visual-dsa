import { useEffect, useMemo, useState } from "react";
import { getModule } from "../algorithms/registry";
import { defaultValues } from "../engine/module";
import { hasWebGL, initialTheme, prefersReducedMotion } from "../lib/webgl";
import { usePlayback } from "../player/hooks";
import { Scene } from "../player/scene/Scene";
import { createPlayerStore, PlayerContext } from "../player/store";
import type { ThemeName } from "../player/theme";

/** Live 3D hero: A* sweeping a large board, looping with a slow orbit drift. */
export default function Hero() {
  const [webgl] = useState(() => hasWebGL());
  const trace = useMemo(() => {
    const mod = getModule("a-star")!;
    return mod.build({ ...defaultValues(mod.settings), size: "large", maze: "random", seed: 21 });
  }, []);
  const store = useMemo(
    () =>
      createPlayerStore(trace, {
        playing: !prefersReducedMotion(),
        speed: 4,
        camera: prefersReducedMotion() ? "fixed" : "cinematic",
        quality: "high",
        labels: false,
        theme: initialTheme(),
        reducedMotion: prefersReducedMotion(),
      }),
    [trace],
  );
  usePlayback(store, { loop: true });
  useEffect(() => {
    const on = (e: Event) => store.getState().set({ theme: (e as CustomEvent<ThemeName>).detail });
    window.addEventListener("vdsa:theme", on);
    return () => window.removeEventListener("vdsa:theme", on);
  }, [store]);
  if (!webgl) return <div className="hero-fallback" />;
  return (
    <PlayerContext.Provider value={store}>
      <Scene trace={trace} family="pathfinding" hero />
    </PlayerContext.Provider>
  );
}
