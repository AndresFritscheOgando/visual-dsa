// Fixed-seed stills of every stage, in both themes and at low and high quality, for
// reviewing the stage look (docs/specs/stage-look.md). Captures the player viewport only.
// Usage: pnpm dev (or preview) in another terminal, then:
//        BASE_URL=http://localhost:4321 node scripts/stage-stills.mjs <out-dir> [slug ...]
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:4321";
const OUT = process.argv[2];
if (!OUT) {
  console.error("usage: node scripts/stage-stills.mjs <out-dir> [slug ...]");
  process.exit(1);
}
/** One representative algorithm per stage. */
const STAGES = {
  array: "quick-sort",
  grid: "a-star",
  graph: "topological-sort",
  tree: "avl",
  table: "lcs",
  string: "kmp",
  linked: "linked-list",
  bucket: "hash-table",
};
/** How far into the trace to look: mid-run, so several states are visible. */
const AT = Number(process.env.STILL_AT ?? 0.4);
const SETTLE_MS = Number(process.env.SETTLE_MS ?? 3500);
const only = process.argv.slice(3);

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CI ? undefined : "chrome" });

for (const [stage, slug] of Object.entries(STAGES)) {
  if (only.length && !only.includes(slug) && !only.includes(stage)) continue;
  for (const theme of ["dark", "light"]) {
    for (const q of ["low", "high"]) {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 860 },
        colorScheme: theme,
        deviceScaleFactor: 1,
      });
      await ctx.addInitScript((th) => localStorage.setItem("vdsa:theme", th), theme);
      const page = await ctx.newPage();
      const url = (s) => `${BASE}/algorithms/${slug}/?cam=fixed&q=${q}${s ? `&s=${s}` : ""}`;
      await page.goto(url());
      const max = Number(await page.locator('input[type="range"]').first().getAttribute("max"));
      await page.goto(url(Math.max(1, Math.round(max * AT))));
      await page.addStyleTag({ content: "astro-dev-toolbar{display:none!important}" });
      await page.waitForSelector(".viewport canvas", { timeout: 30_000 });
      await page.waitForTimeout(SETTLE_MS);
      const file = join(OUT, `${stage}-${theme}-${q}.png`);
      await page.locator(".player .viewport").first().screenshot({ path: file });
      await ctx.close();
      console.log(`done ${file}`);
    }
  }
}
await browser.close();
