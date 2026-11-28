/**
 * Code files tag lines with trailing comments like `# @a:compare` or
 * `// @a:swap,write`. Tags are stripped for display and mapped to line numbers.
 */
const TAG = /\s*(?:#|\/\/)\s*@a:([\w-]+(?:,[\w-]+)*)\s*$/;

export interface ParsedCode {
  lines: string[];
  /** anchor → 0-based line indices */
  anchors: Record<string, number[]>;
}

export function parseCode(source: string): ParsedCode {
  const lines: string[] = [];
  const anchors: Record<string, number[]> = {};
  source
    .replace(/\r\n/g, "\n")
    .replace(/\n+$/, "")
    .split("\n")
    .forEach((raw, i) => {
      const m = raw.match(TAG);
      if (m) {
        for (const a of m[1].split(",")) {
          if (!anchors[a]) anchors[a] = [];
          anchors[a].push(i);
        }
        lines.push(raw.replace(TAG, ""));
      } else {
        lines.push(raw);
      }
    });
  return { lines, anchors };
}

export const LANGUAGES = [
  { id: "pseudo", label: "Pseudocode", ext: "txt" },
  { id: "python", label: "Python", ext: "py" },
  { id: "javascript", label: "JavaScript", ext: "js" },
  { id: "java", label: "Java", ext: "java" },
  { id: "cpp", label: "C++", ext: "cpp" },
] as const;

export type LanguageId = (typeof LANGUAGES)[number]["id"];

export function languageOfFile(file: string): LanguageId | null {
  const ext = file.split(".").pop();
  return LANGUAGES.find((l) => l.ext === ext)?.id ?? null;
}
