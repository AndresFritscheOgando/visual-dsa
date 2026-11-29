import { expect, type Page, test } from "@playwright/test";

// Launch readiness: link preview cards, search engine hygiene and the 404 page.
// These read the built HTML only, so they need no WebGL.

const meta = (page: Page, sel: string) => page.locator(sel).first().getAttribute("content");

/** The path of a full URL, so the checks work on any domain the site is deployed to. */
const pathOf = (url: string | null) => new URL(url ?? "", "http://x").pathname;

const PAGES = ["/", "/algorithms/", "/compare/", "/about/", "/algorithms/kmp/", "/embed/kmp/"];

for (const path of PAGES) {
  test(`preview card is complete: ${path}`, async ({ page, request }) => {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(await meta(page, 'meta[name="twitter:card"]')).toBe("summary_large_image");
    for (const sel of ['meta[property="og:title"]', 'meta[property="og:description"]']) {
      expect(await meta(page, sel), sel).toBeTruthy();
    }
    expect(await meta(page, 'meta[property="og:image:alt"]')).toBeTruthy();
    const image = await meta(page, 'meta[property="og:image"]');
    expect(image).toMatch(/^https:\/\//);
    const res = await request.get(pathOf(image));
    expect(res.status(), `${image} exists`).toBe(200);
    expect(res.headers()["content-type"]).toContain("image/jpeg");
  });
}

test("algorithm pages get their own card", async ({ page }) => {
  await page.goto("/algorithms/dijkstra/", { waitUntil: "domcontentloaded" });
  expect(pathOf(await meta(page, 'meta[property="og:image"]'))).toBe("/og/dijkstra.jpg");
});

test("embeds are noindex and point to the full page", async ({ page }) => {
  await page.goto("/embed/bfs/", { waitUntil: "domcontentloaded" });
  expect(await meta(page, 'meta[name="robots"]')).toBe("noindex");
  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
  expect(pathOf(canonical)).toBe("/algorithms/bfs/");
  await page.goto("/algorithms/bfs/", { waitUntil: "domcontentloaded" });
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
});

test("robots.txt and the sitemap list the real pages, not the embeds", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Sitemap: ");
  const index = await request.get("/sitemap-index.xml");
  expect(index.status()).toBe(200);
  const sitemap = await (await request.get("/sitemap-0.xml")).text();
  expect(sitemap).toContain("/algorithms/kmp/");
  expect(sitemap).not.toContain("/embed/");
});

test("unknown pages show the 404 page", async ({ page }) => {
  const res = await page.goto("/no-such-page/");
  expect(res?.status()).toBe(404);
  await expect(page.locator("h1")).toHaveText("Page not found");
  await expect(page.locator('main a[href="/algorithms/"]')).toBeVisible();
});

test("the footer links to the source", async ({ page }) => {
  await page.goto("/about/", { waitUntil: "domcontentloaded" });
  await expect(page.locator('.site-footer a[href*="github.com"]')).toBeVisible();
});
