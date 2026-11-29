// Renders the 1200×630 link preview cards (Open Graph / X "summary_large_image") from the
// real stage: one per algorithm plus a site card for the home, catalog, compare and About pages.
// X shows only the image and the domain, so the title is drawn onto the card itself.
// Usage: pnpm build && pnpm preview  (in another terminal), then:
//        BASE_URL=http://localhost:4321 pnpm og [slug ...]
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:4321";
const OUT = "public/og";
const SIZE = { width: 1200, height: 630 };
/** The stage fills the right of the card; the text gets a clear column on the left. */
const STAGE = { width: 780, height: 630 };
const TEXT_COLUMN = SIZE.width - STAGE.width;
/** Mid-run moment, like the catalog posters: something is visibly happening. */
const SECONDS = Number(process.env.OG_SECONDS ?? 4);
/** The stage behind the site card. */
const SITE_STAGE = process.env.OG_SITE_STAGE ?? "a-star";
const ALL = readdirSync("src/algorithms", { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== "shared")
  .map((d) => d.name);
const args = process.argv.slice(2);
const SLUGS = args.length ? ALL.filter((s) => args.includes(s)) : ALL;
const SITE = !args.length || args.includes("site");

const font = (w) =>
  readFileSync(
    `node_modules/@fontsource/geist-sans/files/geist-sans-latin-${w}-normal.woff2`,
  ).toString("base64");
const FONTS = [400, 600, 800]
  .map(
    (w) =>
      `@font-face{font-family:Geist;font-weight:${w};src:url(data:font/woff2;base64,${font(w)}) format("woff2")}`,
  )
  .join("");

const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Reads the title and family from the built algorithm page. */
async function metaFor(slug) {
  const html = await (await fetch(`${BASE}/algorithms/${slug}/`)).text();
  const title = decode(html.match(/<h1[^>]*>([^<]+)<\/h1>/)?.[1]?.trim() ?? slug);
  const family = html.match(/href="\/algorithms\/\?family=[^"]+"[^>]*>([^<]+)</)?.[1]?.trim() ?? "";
  return { title, family: decode(family) };
}

function card(shot, { eyebrow, title, line }) {
  return `<!doctype html><html lang="en"><head><style>${FONTS}
  *{margin:0;box-sizing:border-box}
  body{width:${SIZE.width}px;height:${SIZE.height}px;overflow:hidden;background:#070a12;font-family:Geist,sans-serif;color:#f3f6fc}
  img{position:absolute;top:0;left:${TEXT_COLUMN}px;width:${STAGE.width}px;height:${STAGE.height}px}
  .shade{position:absolute;inset:0;background:linear-gradient(90deg,#070a12 ${TEXT_COLUMN}px,rgba(7,10,18,0) ${TEXT_COLUMN + 200}px)}
  .text{position:absolute;left:72px;top:0;bottom:96px;width:${TEXT_COLUMN - 72}px;display:flex;flex-direction:column;justify-content:center;gap:18px}
  .eyebrow{font-weight:600;font-size:24px;letter-spacing:.08em;text-transform:uppercase;color:#7fd8ff}
  h1{font-weight:800;font-size:${title.length > 16 ? 60 : 72}px;line-height:1.02;letter-spacing:-.02em}
  p{font-weight:400;font-size:26px;line-height:1.3;color:#c3cbe0}
  .brand{position:absolute;left:72px;bottom:52px;display:flex;align-items:center;gap:14px;font-weight:600;font-size:28px}
  .logo{display:flex;gap:5px;align-items:flex-end}.logo i{display:block;width:9px;border-radius:2px;background:#7fd8ff}
  .logo i:nth-child(1){height:14px}.logo i:nth-child(2){height:24px}.logo i:nth-child(3){height:18px}
  </style></head><body>
  <img alt="" src="data:image/png;base64,${shot.toString("base64")}">
  <div class="shade"></div>
  <div class="text">${eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : ""}<h1>${esc(title)}</h1><p>${esc(line)}</p></div>
  <div class="brand"><span class="logo"><i></i><i></i><i></i></span>visual-dsa</div>
  </body></html>`;
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CI ? undefined : "chrome" });
const ctx = await browser.newContext({ viewport: SIZE, colorScheme: "dark", deviceScaleFactor: 1 });

/** Captures the stage mid-run. The camera is fixed so every card frames the stage the same way. */
async function stage(slug) {
  const page = await ctx.newPage();
  await page.setViewportSize(STAGE);
  await page.goto(`${BASE}/embed/${slug}/?x=4&cam=fixed&q=high`);
  await page.addStyleTag({ content: "astro-dev-toolbar{display:none!important}" });
  await page.waitForSelector("canvas", { timeout: 30_000 });
  await page.waitForTimeout(SECONDS * 1000);
  const shot = await page.screenshot({ type: "png" });
  await page.close();
  return shot;
}

async function render(name, shot, text) {
  const page = await ctx.newPage();
  await page.setContent(card(shot, text), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(OUT, `${name}.jpg`), type: "jpeg", quality: 86 });
  await page.close();
  console.log(`done ${name}`);
}

for (const slug of SLUGS) {
  const { title, family } = await metaFor(slug);
  await render(slug, await stage(slug), {
    eyebrow: family,
    title,
    line: "Watch it run in 3D, step by step, with synced code in five languages.",
  });
}
if (SITE) {
  await render("site", await stage(SITE_STAGE), {
    eyebrow: "Free · open source",
    title: "See algorithms think.",
    line: `${ALL.length} algorithms and data structures in cinematic, interactive 3D.`,
  });
}
await browser.close();
