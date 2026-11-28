import { PATTERNS } from "../../engine/inputs";
import type { SettingDef } from "../../engine/module";

export function arraySettings(max: number, def: number, extra: SettingDef[] = []): SettingDef[] {
  return [
    { key: "size", label: "Size", kind: "int", min: 4, max, default: def },
    {
      key: "pattern",
      label: "Input pattern",
      kind: "select",
      options: PATTERNS,
      default: "random",
    },
    {
      key: "custom",
      label: "Your values",
      kind: "text",
      default: "38, 27, 43, 3, 9, 82, 10, 55",
      placeholder: "e.g. 5, 3, 8, 1",
      help: `Comma-separated numbers (max ${max}).`,
      when: { pattern: "custom" },
    },
    { key: "seed", label: "Seed", kind: "seed", default: 7 },
    ...extra,
  ];
}
