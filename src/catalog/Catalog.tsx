import { CheckCircleIcon, MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { type AlgorithmMeta, FAMILIES, type Family } from "../engine/module";
import { t } from "../i18n/en";
import { type Progress, readProgress } from "../lib/progress";

export default function Catalog({ items }: { items: AlgorithmMeta[] }) {
  const [q, setQ] = useState("");
  const [family, setFamily] = useState<Family | "all">("all");
  const [props, setProps] = useState<string[]>([]);
  const [progress, setProgress] = useState<Progress>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const read = () => setProgress(readProgress());
    read();
    const params = new URLSearchParams(location.search);
    const f = params.get("family") as Family | null;
    if (f && FAMILIES.includes(f)) setFamily(f);
    setQ(params.get("q") ?? "");
    setProps((params.get("props") ?? "").split(",").filter(Boolean));
    setReady(true);
    window.addEventListener("vdsa:progress", read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener("vdsa:progress", read);
      window.removeEventListener("storage", read);
    };
  }, []);

  // Filters live in the URL so a filtered catalog can be shared or bookmarked.
  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams();
    if (family !== "all") p.set("family", family);
    if (q.trim()) p.set("q", q.trim());
    if (props.length) p.set("props", props.join(","));
    const qs = p.toString();
    history.replaceState(null, "", qs ? `${location.pathname}?${qs}` : location.pathname);
  }, [family, q, props, ready]);

  const allProps = useMemo(() => {
    const count = new Map<string, number>();
    for (const m of items) for (const p of m.properties) count.set(p, (count.get(p) ?? 0) + 1);
    return [...count.entries()]
      .filter(([, c]) => c > 1)
      .map(([p]) => p)
      .sort();
  }, [items]);

  const needle = q.trim().toLowerCase();
  const shown = items.filter((m) => {
    if (family !== "all" && m.family !== family) return false;
    if (props.some((p) => !m.properties.includes(p))) return false;
    if (!needle) return true;
    return [
      m.title,
      m.summary,
      ...m.properties,
      m.family,
      t.catalog.families[m.family],
      m.kind ?? "",
      m.example ?? "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });
  const filtered = family !== "all" || props.length > 0 || needle.length > 0;
  const clear = () => {
    setFamily("all");
    setProps([]);
    setQ("");
  };
  const title = (slug: string) => items.find((m) => m.slug === slug)?.title ?? slug;

  return (
    <div className="catalog">
      <div className="catalog-bar">
        <label className="search">
          <MagnifyingGlassIcon size={18} weight="bold" aria-hidden="true" />
          <input
            type="search"
            placeholder={t.catalog.search}
            aria-label={t.catalog.search}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <div className="chips" role="group" aria-label="Family">
          <button
            type="button"
            aria-pressed={family === "all"}
            className={family === "all" ? "on" : ""}
            onClick={() => setFamily("all")}
          >
            {t.catalog.all}
          </button>
          {FAMILIES.map((f) => {
            const inFam = items.filter((m) => m.family === f);
            const done = inFam.filter((m) => progress[m.slug]?.completed).length;
            return (
              <button
                type="button"
                key={f}
                aria-pressed={family === f}
                className={family === f ? "on" : ""}
                onClick={() => setFamily(f)}
              >
                {t.catalog.families[f]}
                <small title={t.catalog.progress(done, inFam.length)}>
                  <span aria-hidden="true">
                    {done}/{inFam.length}
                  </span>
                  <span className="sr-only">{t.catalog.progress(done, inFam.length)}</span>
                </small>
              </button>
            );
          })}
        </div>
      </div>
      <div className="props-row">
        <span className="dim" id="props-hint">
          {t.catalog.propertiesHint}
        </span>
        <div className="chips props-filter" role="group" aria-labelledby="props-hint">
          {allProps.map((p) => (
            <button
              type="button"
              key={p}
              aria-pressed={props.includes(p)}
              className={props.includes(p) ? "on small" : "small"}
              onClick={() =>
                setProps(props.includes(p) ? props.filter((x) => x !== p) : [...props, p])
              }
            >
              {p}
            </button>
          ))}
        </div>
        {filtered && (
          <button type="button" className="ghost clear" onClick={clear}>
            <XIcon size={14} weight="bold" aria-hidden="true" />
            {t.catalog.clear}
          </button>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {shown.length} of {items.length} algorithms shown
      </p>
      {shown.length === 0 && (
        <div className="empty panel">
          <p>{t.catalog.none}</p>
          <p className="dim">{t.catalog.noneHint}</p>
          <button type="button" onClick={clear}>
            {t.catalog.clear}
          </button>
        </div>
      )}
      <ul className="cards">
        {shown.map((m) => {
          const pr = progress[m.slug];
          return (
            <li key={m.slug} className={`card${pr?.completed ? " completed" : ""}`}>
              <a href={`/algorithms/${m.slug}/`} className="card-link">
                <div className="thumb">
                  <LazyVideo slug={m.slug} />
                  {pr?.completed ? (
                    <span className="badge done">
                      <CheckCircleIcon size={14} weight="fill" aria-hidden="true" />
                      {t.catalog.completed}
                    </span>
                  ) : pr?.visited ? (
                    <span className="badge">{t.catalog.visited}</span>
                  ) : null}
                </div>
                <div className="card-body">
                  {m.kind && m.kind !== "algorithm" && (
                    <span className="kind-tag">{t.catalog.kinds[m.kind]}</span>
                  )}
                  <h2>{m.title}</h2>
                  <p>{m.summary}</p>
                  <p className="cx">
                    <code>{m.complexity.average}</code> average, <code>{m.complexity.space}</code>{" "}
                    space
                  </p>
                  {m.prerequisites.length > 0 && (
                    <p className="prereq">
                      {t.catalog.prerequisites}: {m.prerequisites.map(title).join(", ")}
                    </p>
                  )}
                </div>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Poster frame immediately; the clip loads and plays only while the card is on screen. */
function LazyVideo({ slug }: { slug: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  const poster = `/thumbs/${slug}.jpg`;
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), {
      rootMargin: "200px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el || !visible) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.play().catch(() => {});
    return () => el.pause();
  }, [visible]);
  if (failed) return <img src={poster} alt="" loading="lazy" />;
  return (
    <video
      ref={ref}
      src={visible ? `/thumbs/${slug}.webm` : undefined}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      tabIndex={-1}
      aria-hidden="true"
      onError={() => setFailed(true)}
    />
  );
}
