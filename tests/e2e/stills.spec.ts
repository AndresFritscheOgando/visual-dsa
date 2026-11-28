import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

/**
 * Fixed-seed stills of every v1.1 stage for visual review (spec v1.1 §8), at quality
 * low (the no-post baseline) and high. Written to test-stills/ (Playwright wipes test-results/ on every run).
 * Each page uses its default settings, which are deterministic.
 */
const STAGES: Record<string, string[]> = {
  graph: ["topological-sort"],
  tree: ["trie"],
  table: ["lcs", "knapsack"],
  string: ["kmp", "sliding-window"],
  linked: ["linked-list", "fast-slow-pointers", "lru-cache"],
  bucket: ["hash-table"],
};
const OUT = "test-stills";
/** Moments to capture, as a share of the run. */
const AT = [0.08, 0.45, 1];

const stepCount = async (page: import("@playwright/test").Page) => {
  const text = (await page.locator(".stepcount").first().textContent()) ?? "";
  return Number(text.match(/of (\d+)/)?.[1] ?? 1);
};

mkdirSync(OUT, { recursive: true });

for (const [stage, slugs] of Object.entries(STAGES)) {
  for (const slug of slugs) {
    for (const q of ["low", "high"]) {
      test(`still: ${stage} / ${slug} @ ${q}`, async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.goto(`/algorithms/${slug}/?q=${q}&cam=fixed`);
        await expect(page.locator(".viewport canvas")).toBeVisible({ timeout: 20_000 });
        const n = await stepCount(page);
        for (const share of AT) {
          const s = Math.max(0, Math.round((n - 1) * share));
          await page.goto(`/algorithms/${slug}/?q=${q}&cam=fixed&s=${s}`);
          await expect(page.locator(".viewport canvas")).toBeVisible({ timeout: 20_000 });
          // Fonts and the camera's damped fit settle in well under two seconds.
          await page.waitForTimeout(1800);
          await page
            .locator(".viewport")
            .screenshot({ path: `${OUT}/${slug}-${q}-${String(Math.round(share * 100))}.png` });
        }
        expect(errors).toEqual([]);
      });
    }
  }
}
