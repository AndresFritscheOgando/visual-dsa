import { expect, test } from "@playwright/test";

const SLUGS = [
  "bubble-sort",
  "insertion-sort",
  "merge-sort",
  "quick-sort",
  "heap-sort",
  "binary-search",
  "bfs",
  "dfs",
  "dijkstra",
  "a-star",
  "bst",
  "avl",
  "topological-sort",
  "trie",
  "lcs",
  "knapsack",
  "kmp",
  "sliding-window",
  "linked-list",
  "fast-slow-pointers",
  "hash-table",
  "lru-cache",
];

const stepNumber = async (page: import("@playwright/test").Page) => {
  const text = (await page.locator(".stepcount").first().textContent()) ?? "";
  return Number(text.match(/Step (\d+)/)?.[1] ?? 0);
};

for (const slug of SLUGS) {
  test(`${slug}: renders, plays, steps and scrubs`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`/algorithms/${slug}/?q=low`);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator(".viewport canvas")).toBeVisible({ timeout: 20_000 });
    await expect(page.locator(".code .ln").first()).toBeVisible();
    // Explanation content is server-rendered.
    await expect(page.locator(".prose h2").first()).toBeVisible();

    expect(await stepNumber(page)).toBe(1);
    // Keys pressed before the player's listeners attach would be lost.
    await expect(page.locator(".player[data-ready]")).toBeAttached();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => stepNumber(page)).toBe(3);
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => stepNumber(page)).toBe(2);

    await page.getByRole("button", { name: "Play" }).click();
    await expect.poll(() => stepNumber(page), { timeout: 10_000 }).toBeGreaterThan(3);
    await page.getByRole("button", { name: "Pause" }).click();

    // Scrub to the end via the timeline slider.
    const slider = page.getByRole("slider", { name: "Timeline position" });
    const max = await slider.getAttribute("max");
    await slider.fill(String(max));
    await expect(page.locator(".caption")).not.toBeEmpty();
    await expect(page.locator(".active").first()).toBeAttached();
    expect(errors).toEqual([]);
  });
}

test("settings change rebuilds the run and lands in the URL", async ({ page }) => {
  await page.goto("/algorithms/quick-sort/?q=low");
  await expect(page.locator(".viewport canvas")).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("Pivot strategy").selectOption("last");
  await expect(page).toHaveURL(/pivot=last/);
  await page.getByLabel("Input pattern").selectOption("custom");
  await page.getByLabel("Your values").fill("9, 2, 7, 1");
  await page.getByLabel("Your values").press("Enter");
  await expect(page).toHaveURL(/custom=9/);
  await expect(page.locator(".caption")).toContainText("4 values");
});

for (const slug of ["bfs", "lcs", "hash-table"]) {
  test(`no-WebGL fallback still teaches: ${slug}`, async ({ page }) => {
    await page.goto(`/algorithms/${slug}/?nowebgl=1`);
    await expect(page.locator(".fallback")).toBeVisible();
    await expect(page.locator(".fallback video")).toHaveAttribute("poster", `/thumbs/${slug}.jpg`);
    await expect(page.locator(".log-panel li").first()).toBeVisible();
  });
}

test("catalog lists, filters and searches", async ({ page }) => {
  await page.goto("/algorithms/");
  await expect(page.locator(".card")).toHaveCount(22);
  await page.getByRole("button", { name: /Trees/ }).click();
  await expect(page.locator(".card")).toHaveCount(3);
  await page.getByRole("button", { name: /Patterns/ }).click();
  await expect(page.locator(".card")).toHaveCount(2);
  await expect(page.locator(".card .kind-tag").first()).toHaveText(/Pattern/i);
  await expect(page).toHaveURL(/family=patterns/);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search algorithms" }).fill("heuristic");
  await expect(page.locator(".card")).toHaveCount(1);
  await expect(page).toHaveURL(/q=heuristic/);
  await page.getByRole("button", { name: "Clear filters" }).first().click();
  await expect(page.locator(".card")).toHaveCount(22);
});

test("home shows one tile per family", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".family")).toHaveCount(10);
  for (const name of ["Graphs", "Dynamic programming", "Lists", "Hashing", "Strings", "Patterns"])
    await expect(page.locator(".family h3", { hasText: name })).toBeVisible();
});

test("patterns name the technique and their one example problem", async ({ page }) => {
  await page.goto("/algorithms/sliding-window/?q=low");
  await expect(page.locator("h1")).toHaveText("Sliding window");
  await expect(page.locator(".lede .example")).toContainText(
    "longest substring without repeating characters",
  );
});

test("text operation sequences rebuild the run", async ({ page }) => {
  await page.goto("/algorithms/linked-list/?q=low");
  await expect(page.locator(".viewport canvas")).toBeVisible({ timeout: 20_000 });
  const ops = page.getByLabel("Operations");
  await expect(ops).toHaveValue(/append 4/);
  await ops.fill("append 1, oops, append 2, reverse");
  await ops.press("Enter");
  // The committed sequence lands in the URL (the default also starts with "append").
  await expect(page).toHaveURL(/oops/);
  await expect(page.locator(".caption")).toContainText('Skipped 1 unreadable entry: "oops"');
});

test("compare page races four lanes", async ({ page }) => {
  await page.goto("/compare/?kind=pathfinding");
  await expect(page.locator(".lane")).toHaveCount(4);
  await page.getByLabel("Speed").selectOption("8");
  await page.getByRole("button", { name: "Start race" }).click();
  // Four lanes render at once; CI draws them in software, so give it room.
  await expect(page.getByRole("region", { name: "Results" })).toBeVisible({
    timeout: process.env.CI ? 100_000 : 40_000,
  });
  await expect(page.locator(".place-pill")).toHaveCount(4);
});

test("graph node pickers list the graph's nodes", async ({ page }) => {
  await page.goto("/algorithms/dijkstra/?q=low");
  const goal = page.getByLabel("Goal node");
  await expect(goal).toHaveValue("9");
  await expect(goal.locator("option")).toHaveCount(10);
  await expect(goal.locator("option:checked")).toHaveText("J");
});

test("mobile layout has no horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/algorithms/", "/algorithms/quick-sort/?q=low", "/compare/"]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("progress is tracked", async ({ page }) => {
  await page.goto("/algorithms/binary-search/?q=low");
  await expect(page.locator(".viewport canvas")).toBeVisible({ timeout: 20_000 });
  const slider = page.getByRole("slider", { name: "Timeline position" });
  await slider.fill((await slider.getAttribute("max")) ?? "0");
  await expect(page.locator(".progress-toggle.done")).toBeVisible();
  await page.goto("/algorithms/");
  await expect(page.locator(".card.completed")).toHaveCount(1);
});
