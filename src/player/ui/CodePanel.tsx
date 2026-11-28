import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { LANGUAGES, type LanguageId, parseCode } from "../../engine/code";
import { t as s } from "../../i18n/en";
import { currentStep, usePlayer, usePlayerStore } from "../store";

export type CodeFiles = Partial<Record<LanguageId, string>>;

const KEYWORDS = new Set(
  "procedure function def return if then else elif for while do to in and or not let const var int void bool boolean public static class import from new break continue true false True False None null auto vector struct using namespace include end repeat until of each downto long double string String final private".split(
    " ",
  ),
);

const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Single-pass tokenizer: comments, strings, numbers, keywords. */
function highlight(line: string, lang: LanguageId): string {
  const re =
    lang === "python"
      ? /(#.*$)|("[^"]*"|'[^']*')|(\b\d+\b)|([A-Za-z_]\w*)/g
      : /(\/\/.*$|▹.*$)|("[^"]*"|'[^']*')|(\b\d+\b)|([A-Za-z_]\w*)/g;
  let out = "";
  let last = 0;
  for (const m of line.matchAll(re)) {
    const i = m.index ?? 0;
    out += esc(line.slice(last, i));
    const [tok, com, str, num, word] = m;
    if (com) out += `<span class="tk-c">${esc(com)}</span>`;
    else if (str) out += `<span class="tk-s">${esc(str)}</span>`;
    else if (num) out += `<span class="tk-n">${num}</span>`;
    else if (word && KEYWORDS.has(word)) out += `<span class="tk-k">${word}</span>`;
    else out += esc(tok);
    last = i + tok.length;
  }
  return out + esc(line.slice(last));
}

export function CodePanel({ code }: { code: CodeFiles }) {
  const store = usePlayerStore();
  const lang = usePlayer((st) => st.lang);
  const trace = usePlayer((st) => st.trace);
  const idx = usePlayer((st) => currentStep(st.t));
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const parsed = useMemo(() => {
    const out: Partial<Record<LanguageId, ReturnType<typeof parseCode>>> = {};
    for (const l of LANGUAGES) if (code[l.id]) out[l.id] = parseCode(code[l.id]!);
    return out;
  }, [code]);
  const cur = parsed[lang] ?? parsed.pseudo;
  const anchor = trace.steps[idx]?.anchor;
  const active = new Set(cur && anchor ? (cur.anchors[anchor] ?? []) : []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: re-run to follow the current step
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>(".ln.active");
    const c = box.current;
    if (!el || !c) return;
    const top = el.offsetTop - c.clientHeight / 2 + el.clientHeight;
    c.scrollTo({ top, behavior: "smooth" });
  }, [idx, lang]);

  const copy = async () => {
    if (!cur) return;
    try {
      await navigator.clipboard.writeText(cur.lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* ignore */
    }
  };

  return (
    <section className="panel code-panel" aria-label={s.player.code}>
      <div className="tabs" role="tablist">
        {LANGUAGES.filter((l) => parsed[l.id]).map((l) => (
          <button
            type="button"
            role="tab"
            aria-selected={lang === l.id}
            key={l.id}
            className={lang === l.id ? "on" : ""}
            onClick={() => store.getState().set({ lang: l.id })}
          >
            {l.label}
          </button>
        ))}
        <span className="spacer" />
        <button
          type="button"
          className="ghost icon-btn copy-btn"
          onClick={copy}
          aria-label={copied ? s.player.copiedCode : s.player.copyCode}
          title={copied ? s.player.copiedCode : s.player.copyCode}
        >
          {copied ? <CheckIcon size={16} weight="bold" /> : <CopyIcon size={16} weight="bold" />}
        </button>
      </div>
      <div className="code" ref={box}>
        <pre>
          {cur?.lines.map((line, i) => (
            <div
              key={i}
              className={`ln${active.has(i) ? " active" : ""}`}
              // biome-ignore lint/security/noDangerouslySetInnerHtml: escaped above
              dangerouslySetInnerHTML={{ __html: `<i>${i + 1}</i>${highlight(line, lang) || " "}` }}
            />
          ))}
        </pre>
      </div>
    </section>
  );
}

export function CallStack() {
  const trace = usePlayer((st) => st.trace);
  const idx = usePlayer((st) => currentStep(st.t));
  const hasStack = useMemo(() => trace.steps.some((x) => x.stack.length > 0), [trace]);
  if (!hasStack) return null;
  const stack = trace.steps[idx]?.stack ?? [];
  const top = [...stack].reverse();
  const shown = top.slice(0, 7);
  return (
    <section className="panel stack-panel" aria-label={s.player.callStack}>
      <h3>{s.player.callStack}</h3>
      {shown.length === 0 && <p className="dim">{s.player.callStackEmpty}</p>}
      <ol>
        {shown.map((f, i) => (
          <li
            key={`${stack.length - i}-${f}`}
            className={i === 0 ? "top" : ""}
            style={{ opacity: 1 - i * 0.1 }}
          >
            {f}
          </li>
        ))}
      </ol>
      {top.length > shown.length && (
        <p className="dim">{s.player.more(top.length - shown.length)}</p>
      )}
    </section>
  );
}
