const KEY = "vdsa:progress";

export interface ProgressEntry {
  visited: boolean;
  completed: boolean;
}
export type Progress = Record<string, ProgressEntry>;

export function readProgress(): Progress {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Progress;
  } catch {
    return {};
  }
}

function write(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    window.dispatchEvent(new CustomEvent("vdsa:progress"));
  } catch {
    /* storage unavailable */
  }
}

export function markVisited(slug: string): void {
  const p = readProgress();
  if (p[slug]?.visited) return;
  p[slug] = { completed: p[slug]?.completed ?? false, visited: true };
  write(p);
}

export function setCompleted(slug: string, completed: boolean): void {
  const p = readProgress();
  p[slug] = { visited: true, completed };
  write(p);
}
