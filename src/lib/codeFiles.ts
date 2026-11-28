import { type LanguageId, languageOfFile } from "../engine/code";

/** Build-time: raw code files of every algorithm, grouped by slug and language. */
const files = import.meta.glob("../algorithms/*/code/*", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

export function codeFor(slug: string): Partial<Record<LanguageId, string>> {
  const out: Partial<Record<LanguageId, string>> = {};
  for (const [path, src] of Object.entries(files)) {
    const m = path.match(/algorithms\/([^/]+)\/code\/([^/]+)$/);
    if (!m || m[1] !== slug) continue;
    const lang = languageOfFile(m[2]);
    if (lang) out[lang] = src;
  }
  return out;
}
