// Records a short looping clip of every algorithm for the catalog cards, plus a poster
// frame shown while the clip loads (and as the still image when motion is reduced).
// Usage: pnpm build && pnpm preview  (in another terminal), then:
//        BASE_URL=http://localhost:4321 pnpm thumbnails [slug ...]
//        POSTERS_ONLY=1 ... to refresh only the posters.
import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:4321";
const OUT = "public/thumbs";
const TMP = ".tmp-thumbs";
const SECONDS = Number(process.env.THUMB_SECONDS ?? 7);
/** Mid-run moment for the poster: something is visibly happening. */
const POSTER_SECONDS = Number(process.env.POSTER_SECONDS ?? 4);
const POSTERS_ONLY = process.env.POSTERS_ONLY === "1";
const SIZE = { width: 640, height: 360 };
const SLUGS = readdirSync("src/algorithms", { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== "shared")
  .map((d) => d.name)
  .filter((s) => !process.argv[2] || process.argv.slice(2).includes(s));

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : "chrome",
});
const embedUrl = (slug) => `${BASE}/embed/${slug}/?x=4&cam=fixed&q=medium`;
// Clips and posters share the dark keynote look, whatever the machine's OS theme is.
const CONTEXT = { viewport: SIZE, colorScheme: "dark", deviceScaleFactor: 1 };
/** Open the embed and hide dev-only overlays (Astro's dev toolbar) so they never get captured. */
async function open(ctx, slug) {
  const page = await ctx.newPage();
  await page.goto(embedUrl(slug));
  await page.addStyleTag({ content: "astro-dev-toolbar{display:none!important}" });
  await page.waitForSelector("canvas", { timeout: 30_000 });
  return page;
}

for (const slug of SLUGS) {
  if (!POSTERS_ONLY) {
    rmSync(TMP, { recursive: true, force: true });
    const ctx = await browser.newContext({ ...CONTEXT, recordVideo: { dir: TMP, size: SIZE } });
    const page = await open(ctx, slug);
    await page.waitForTimeout(SECONDS * 1000);
    const video = page.video();
    await ctx.close();
    const path = await video.path();
    renameSync(path, join(OUT, `${slug}.webm`));
  }

  const ctx = await browser.newContext(CONTEXT);
  const page = await open(ctx, slug);
  await page.waitForTimeout(POSTER_SECONDS * 1000);
  await page.screenshot({ path: join(OUT, `${slug}.jpg`), type: "jpeg", quality: 78 });
  await ctx.close();
  console.log(`done ${slug}`);
}
await browser.close();
rmSync(TMP, { recursive: true, force: true });
