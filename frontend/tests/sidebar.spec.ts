import { expect, test, type Page } from "@playwright/test";

async function holdProjectRequest(page: Page, path: string) {
  const { promise, resolve } = Promise.withResolvers<void>();
  const pattern = "**/api/projects/*/" + path;
  // React Strict Mode can abort the first request and repeat it on remount.
  await page.route(pattern, async (route) => {
    await promise;
    await route.continue();
  });
  return resolve;
}

for (const slow of ["gsc", "source"]) {
  test(`Connectors keeps history actions in place when ${slow} is slow`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const release = await holdProjectRequest(page, slow);
    const fast = slow === "gsc" ? "source" : "gsc";
    const response = page.waitForResponse("**/api/projects/*/" + fast);
    const overview = page.getByRole("link", { name: "Open overview" });
    const csv = page.getByRole("button", { name: "Import historical CSV" });
    try {
      await page.goto("/sources");
      await (await response).finished();
      await expect(page.getByRole("main").getByRole("status")).toContainText(
        slow === "gsc" ? "Checking connection" : "Checking history",
      );
      await expect(overview).toBeHidden();
      await expect(csv).toBeHidden();
    } finally {
      release();
    }
    await expect(overview).toBeVisible();
    await expect(csv).toBeVisible();
  });
}

test("the report header stays in place as dates load on narrow screens", async ({
  page,
}) => {
  for (const [path, width] of [
    ["/", 390],
    ["/performance", 390],
    ["/", 820],
  ] as const) {
    await page.setViewportSize({ width, height: 844 });
    const release = await holdProjectRequest(page, "search?*");
    await page.goto(path);
    const main = page.getByRole("main");
    await expect(main.getByRole("status")).toHaveText("Loading report…");
    await page.evaluate(() => document.fonts.ready);
    const start = (await main.boundingBox())!.y;
    release();
    await expect(page.getByRole("table")).toBeVisible();
    expect((await main.boundingBox())!.y).toBeCloseTo(start, 0);
  }
});

test("the interactive mockup's groups are discoverable with one project switcher", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Project" });
  await expect(page.getByRole("button", { name: /Workspace/ })).toHaveCount(1);
  await expect(nav.getByRole("link", { name: "Overview" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const groups: Record<string, string[]> = {
    "Search intelligence": [
      "Organic performance",
      "Keywords",
      "Landing pages",
      "Indexing",
      "Backlinks",
    ],
    "AI intelligence": [
      "AI visibility",
      "Citations & mentions",
      "Prompt monitoring",
      "AI crawlers",
      "Discoverability",
    ],
    "Content intelligence": [
      "Programmatic SEO",
      "Page templates",
      "Content performance",
      "Content quality",
    ],
    "Technical SEO": [
      "Site audit",
      "Crawl explorer",
      "Internal links",
      "Core Web Vitals",
    ],
    "Revenue intelligence": [
      "Revenue overview",
      "Attribution",
      "Conversions",
      "Campaign performance",
      "Purchase timing",
    ],
  };
  for (const [title, items] of Object.entries(groups)) {
    const toggle = nav.getByRole("button", { name: title, exact: true });
    await expect(toggle).toBeVisible();
    if ((await toggle.getAttribute("aria-expanded")) === "false")
      await toggle.click();
    for (const name of items)
      await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
  }
  for (const name of [
    "Recommendations",
    "Alerts",
    "Connectors",
    "Data health",
    "Project settings",
    "Account settings",
  ]) {
    await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
  }
  const hrefs = await nav
    .getByRole("link")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  expect(new Set(hrefs).size).toEqual(hrefs.length);
  await expect(
    page.getByRole("heading", { name: "Clicks by weekday" }),
  ).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Clicks by weekday" }).getByRole("listitem"),
  ).toHaveCount(7);
  await expect(
    page.getByRole("img", { name: /Clicks over 28 days/ }),
  ).toBeVisible();
});

test("planned reports support direct entry, history and switching projects", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Project" });
  await nav.getByRole("button", { name: "AI intelligence" }).click();
  await nav.getByRole("link", { name: "Prompt monitoring" }).click();
  await expect(page).toHaveURL(/\/ai\/prompts$/);
  await expect(
    page.getByRole("heading", { name: "Prompt monitoring", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByText("Planned", { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Date range" })).toHaveCount(
    0,
  );
  await page.reload();
  await expect(
    nav.getByRole("link", { name: "Prompt monitoring" }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: /Workspace/ }).click();
  await page.getByRole("button", { name: "Add project" }).click();
  await page
    .getByLabel("Project name")
    .fill("Navigation test " + "x".repeat(60));
  await page
    .getByLabel("Website domain")
    .fill("navigation-" + Date.now() + ".example.org");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(
    page.getByRole("button", { name: /Navigation test/ }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/ai\/prompts$/);
  await nav.getByRole("link", { name: "Connectors" }).click();
  await expect(page).toHaveURL(/\/sources$/);
  await page.goBack();
  await expect(
    nav.getByRole("link", { name: "Prompt monitoring" }),
  ).toHaveAttribute("aria-current", "page");
  await nav.getByRole("button", { name: "AI intelligence" }).click();
  await expect(nav.getByRole("link", { name: "AI visibility" })).toBeHidden();
  await nav.getByRole("link", { name: "Overview" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Overview" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    nav.getByRole("button", { name: "AI intelligence" }),
  ).toHaveAttribute("aria-expanded", "false");
});

test("the range picker is custom, keyboard operable and dismissible", async ({
  page,
}) => {
  await page.goto("/");
  const range = page.getByRole("combobox", { name: "Date range" });
  await range.focus();
  await range.press("Enter");
  const menu = page.getByRole("listbox", { name: "Date range" });
  await expect(menu).toBeVisible();
  await range.press("End");
  await range.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(range).toBeFocused();
  await expect(range).toContainText("Last 28 days");
  await range.press("Enter");
  await range.press("Home");
  await range.press("Enter");
  await expect(
    page.getByRole("img", { name: /Clicks over 7 days/ }),
  ).toBeVisible();
  await expect(range).toBeFocused();
  await range.click();
  await page.getByRole("heading", { name: "Overview", exact: true }).click();
  await expect(menu).toHaveCount(0);
});

test("wide dashboards and source settings fill the available main area", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2560, height: 1210 });
  await page.goto("/");
  const metrics = page.getByRole("button", { name: /Impressions/ });
  await expect(metrics).toBeVisible();
  const right = (await page
    .getByRole("button", { name: /Avg. position/ })
    .boundingBox())!;
  expect(2560 - right.x - right.width).toBeLessThan(60);
  await page.getByRole("link", { name: "Connectors", exact: true }).click();
  const source = page.getByRole("region", { name: "Google Search Console" });
  await expect(source).toBeVisible();
  const box = (await source.boundingBox())!;
  expect(2560 - box.x - box.width).toBeLessThan(60);
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await expect(page.getByRole("navigation", { name: "Project" })).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Toggle navigation" }),
  ).toBeFocused();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Google Search Console" }),
  ).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Project" })).toBeHidden();
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await expect(page.getByRole("navigation", { name: "Project" })).toBeVisible();
});

test("phone navigation reaches the last roadmap group and returns focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 620 });
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Toggle navigation" });
  await toggle.click();
  const drawer = page.getByRole("dialog", { name: "Navigation" });
  await drawer.getByRole("button", { name: "Revenue intelligence" }).click();
  await drawer.getByRole("link", { name: "Purchase timing" }).click();
  await expect(drawer).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Purchase timing", level: 1 }),
  ).toBeVisible();
  await toggle.click();
  await expect(
    drawer.getByRole("link", { name: "Purchase timing" }),
  ).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test.describe("Touch controls", () => {
  test.use({ hasTouch: true });
  test("range labels fit on phones and laptops and touch selects a new period", async ({
    page,
  }) => {
    await page.goto("/");
    const range = page.getByRole("combobox", { name: "Date range" });
    await expect(range).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 720 });
      await expect(range).toContainText("Last 28 days");
      const clipped = await range.evaluate((el) =>
        [...el.children].some(
          (child) => child.scrollWidth > child.clientWidth + 1,
        ),
      );
      expect(clipped, "Full date label at " + width).toBe(false);
    }
    await range.tap();
    await page.getByRole("option", { name: "Last 90 days" }).tap();
    await expect(
      page.getByRole("img", { name: /Clicks over 90 days/ }),
    ).toBeVisible();
    await expect(page.getByRole("listbox")).toHaveCount(0);
  });
});

test("on a short laptop, the default sidebar keeps settings and connectors in view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Project" });
  for (const name of [
    "Overview",
    "Organic performance",
    "Connectors",
    "Project settings",
  ]) {
    await expect(nav.getByRole("link", { name, exact: true })).toBeInViewport({
      ratio: 1,
    });
  }
  await expect(
    page.getByRole("link", { name: "Account settings" }),
  ).toBeInViewport({ ratio: 1 });
});

test("changing to desktop with Add project open restores page scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 720 });
  await page.goto("/performance");
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("button", { name: /Workspace/ }).click();
  await page.getByRole("button", { name: "Add project" }).click();
  await expect(page.getByLabel("Project name")).toBeFocused();
  await page.setViewportSize({ width: 1280, height: 600 });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Project" })).toBeVisible();
  await page.mouse.move(900, 420);
  await page.mouse.wheel(0, 270);
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(0);
});

test("a hidden sidebar still identifies which site owns the report", async ({
  page,
}) => {
  await page.goto("/");
  await page.setViewportSize({ width: 390, height: 844 });
  const banner = page.getByRole("banner");
  await expect(
    banner.getByText("workspace.example.org", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Project" })).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 860 });
  await expect(page.getByRole("navigation", { name: "Project" })).toBeVisible();
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await expect(
    banner.getByText("workspace.example.org", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "View all" }).click();
  await expect(
    banner.getByRole("heading", { name: "Organic performance" }),
  ).toBeVisible();
  await expect(
    banner.getByText("workspace.example.org", { exact: true }),
  ).toBeVisible();
});

test("a planned destination opens without fetching private reports", async ({
  page,
}) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.pathname.startsWith("/api/projects/")) calls.push(url.pathname);
  });
  await page.goto("/technical/site-audit");
  const main = page.getByRole("main");
  await expect(main.getByRole("region", { name: "Roadmap" })).toBeVisible();
  await main.getByRole("link", { name: /Crawl explorer/ }).click();
  await expect(
    page.getByRole("heading", { name: "Crawl explorer", level: 1 }),
  ).toBeVisible();
  expect(calls).toEqual([]);
});
