import { expect, test, type Page } from "@playwright/test";

async function chooseRange(page: Page, days: number) {
  await page.getByRole("combobox", { name: "Date range" }).click();
  await page
    .getByRole("option", { name: "Last " + days + " days", exact: true })
    .click();
}

test("an imported project opens and compares two periods", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Workspace/ })).toHaveCount(1);
  await expect(
    page.getByRole("heading", { name: "Overview", exact: true }),
  ).toBeVisible();
  await chooseRange(page, 7);
  await expect(
    page.getByRole("img", { name: /Clicks over 7 days/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Impressions/ }).click();
  await expect(
    page.getByRole("img", { name: /Impressions over 7 days/ }),
  ).toBeVisible();
});

test("project switches keep the current report and restore project-specific dates", async ({
  page,
}) => {
  const name = "Atlas " + Date.now();
  await page.goto("/");
  await chooseRange(page, 7);
  await page.getByRole("link", { name: "Organic performance" }).click();
  await expect(page).toHaveURL(/\/performance$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Organic performance" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Workspace/ }).click();
  await page.getByRole("button", { name: "Add project" }).click();
  await page.getByLabel("Project name").fill(name);
  await page
    .getByLabel("Website domain")
    .fill("site-" + Date.now() + ".example.org");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Organic performance" }),
  ).toBeVisible();
  await expect(page.getByText("No search data yet")).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: new RegExp(name) }),
  ).toBeVisible();
  await page.getByRole("button", { name: new RegExp(name) }).click();
  await page.getByRole("button", { name: /Workspace/ }).click();
  await expect(
    page.getByRole("combobox", { name: "Date range" }),
  ).toContainText("Last 7 days");
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(8);
});

test("a new project imports daily search data and corrects a date", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Workspace/ }).click();
  await page.getByRole("button", { name: "Add project" }).click();
  await page.getByLabel("Project name").fill("Example");
  await page
    .getByLabel("Website domain")
    .fill("import-" + Date.now() + ".example.org");
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("link", { name: "Connect Search Console" }).click();
  await page.getByText("Import historical CSV").click();
  const input = page.getByLabel("Search Console CSV");
  const upload = async (text: string) => {
    await input.setInputFiles({
      name: "Chart.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(text),
    });
    await page.getByRole("button", { name: "Import CSV" }).click();
  };
  await upload("not a chart");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Chart.csv",
  );
  const header = "Date,Clicks,Impressions,CTR,Position\n";
  await upload(header + "2026-03-08,10,100,10%,3.5\n2026-03-06,15,300,5%,8.5");
  await expect(page.getByRole("status")).toContainText("2 days imported");
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(page.getByRole("button", { name: /Clicks/ })).toContainText(
    "25",
  );
  await expect(page.getByRole("button", { name: /Average CTR/ })).toContainText(
    "6.25%",
  );
  const week = page.getByRole("list", { name: "Clicks by weekday" });
  await expect(
    week.getByRole("listitem").filter({ hasText: "Fri" }),
  ).toContainText("15");
  await expect(
    week.getByRole("listitem").filter({ hasText: "Sat" }),
  ).toContainText("—");
  await expect(
    week.getByRole("listitem").filter({ hasText: "Sun" }),
  ).toContainText("10");
  await expect(page.getByText(/2 of 28 days reported/)).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Chart metric" }),
  ).toHaveAccessibleDescription(/2 of 28 days reported/);
  await page.getByRole("link", { name: "Connectors" }).click();
  await page.getByText("Import historical CSV").click();
  await upload(header + "2026-03-08,2,100,2%,4");
  await expect(page.getByRole("status")).toContainText("1 day imported");
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(page.getByRole("button", { name: /Clicks/ })).toContainText(
    "17",
  );
});

test("phone navigation opens a report and project dialog by keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("link", { name: "Organic performance" }).click();
  await expect(page).toHaveURL(/\/performance$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Organic performance" }),
  ).toBeVisible();
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const toggle = page.getByRole("button", { name: "Toggle navigation" });
  await toggle.click();
  const select = page.getByRole("button", { name: /Workspace/ });
  await select.click();
  await page.getByRole("button", { name: "Add project" }).click();
  await expect(page.getByLabel("Project name")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(select).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("a report failure can be retried without losing the project", async ({
  page,
}) => {
  await page.route("**/api/projects/*/search?*", (route) =>
    route.fulfill({ status: 503, json: { detail: "Service unavailable" } }),
  );
  await page.goto("/");
  const retry = page.getByRole("button", { name: "Retry" });
  await expect(retry).toBeVisible();
  await page.unrouteAll();
  await retry.click();
  await expect(page.getByRole("img", { name: /Clicks over/ })).toBeVisible();
});

test("project edits survive invalid and duplicate domain errors", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Workspace/ }).click();
  await page.getByRole("button", { name: "Add project" }).click();
  const dialog = page.getByRole("dialog", { name: "Add project" });
  const name = page.getByLabel("Project name");
  const domain = page.getByLabel("Website domain");
  const submit = page.getByRole("button", { name: "Create project" });
  await name.fill("Docs");
  await domain.fill("not a domain");
  await submit.click();
  await expect(dialog.getByRole("alert")).toContainText("domain");
  await expect(name).toHaveValue("Docs");
  const host = "docs-" + Date.now() + ".example.org";
  await domain.fill(host);
  await submit.click();
  await page.getByRole("button", { name: /Docs/ }).click();
  await page.getByRole("button", { name: "Add project" }).click();
  await name.fill("Another name");
  await domain.fill("https://" + host.toUpperCase() + "/");
  await submit.click();
  await expect(dialog.getByRole("alert")).toContainText("already");
  await expect(name).toHaveValue("Another name");
});

test("changing dates preserves the selected metric", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Impressions/ }).click();
  await chooseRange(page, 90);
  await expect(
    page.getByRole("img", { name: /Impressions over 90 days/ }),
  ).toBeVisible();
});

test("phone users can see the daily columns together", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const table = page.getByRole("table");
  await expect(table).toBeVisible();
  const rect = await table.boundingBox();
  expect(rect!.x + rect!.width).toBeLessThanOrEqual(390);
});

test("browsing prior periods and returning to the latest data", async ({
  page,
}) => {
  await page.goto("/");
  await chooseRange(page, 7);
  const clicks = page.getByRole("button", { name: /Clicks/ });
  await expect(
    page.getByRole("img", { name: /Clicks over 7 days/ }),
  ).toBeVisible();
  const recent = await clicks.innerText();
  const prior = page.getByRole("button", {
    name: "Previous 7 days",
    exact: true,
  });
  const next = page.getByRole("button", { name: "Next 7 days", exact: true });
  await expect(next).toBeDisabled();
  await prior.click();
  await expect(next).toBeEnabled();
  const older = await clicks.innerText();
  expect(older).not.toBe(recent);
  await page.getByRole("link", { name: "Organic performance" }).click();
  await expect(page).toHaveURL(/\/performance$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Organic performance" }),
  ).toBeVisible();
  await expect(next).toBeEnabled();
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  expect(await clicks.innerText()).toBe(older);
  await next.click();
  await expect(next).toBeDisabled();
  expect(await clicks.innerText()).toBe(recent);
});

test("keyboard users inspect daily chart values and dismiss the tooltip", async ({
  page,
}) => {
  await page.goto("/");
  const plot = page.getByRole("img", { name: /Clicks over 28 days/ });
  await expect(plot).toBeVisible();
  await plot.focus();
  const rows = page.getByRole("table").getByRole("row");
  const recent = await rows.nth(1).getByRole("cell").first().innerText();
  const older = await rows.nth(2).getByRole("cell").first().innerText();
  const tip = page.getByRole("tooltip");
  await expect(tip).toContainText(recent);
  await page.keyboard.press("ArrowLeft");
  await expect(tip).toContainText(older);
  await page.keyboard.press("Escape");
  await expect(tip).toHaveCount(0);
});

test("complete periods distinguish no change from a decline", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Workspace/ }).click();
  await page.getByRole("button", { name: "Add project" }).click();
  await page.getByLabel("Project name").fill("Period test");
  await page
    .getByLabel("Website domain")
    .fill("period-" + Date.now() + ".example.org");
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("link", { name: "Connect Search Console" }).click();
  await page.getByText("Import historical CSV").click();
  const csv = [
    "Date,Clicks,Impressions,CTR,Position",
    ...Array.from(
      { length: 14 },
      (_, i) =>
        "2026-01-" +
        String(i + 1).padStart(2, "0") +
        (i < 7 ? ",10,100,10%,7" : ",10,200,5%,4"),
    ),
  ].join("\n");
  await page.getByLabel("Search Console CSV").setInputFiles({
    name: "Chart.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await page.getByRole("button", { name: "Import CSV" }).click();
  await page.getByRole("link", { name: "View overview" }).click();
  await chooseRange(page, 7);
  await expect(page.getByRole("button", { name: /Clicks/ })).toContainText(
    "No change",
  );
  await expect(page.getByRole("button", { name: /Average CTR/ })).toContainText(
    "5 pp",
  );
  await expect(
    page.getByRole("button", { name: /Avg. position/ }),
  ).toHaveAccessibleName(/improved by 3/i);
});

test("the report stays in the content column at the desktop breakpoint", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto("/");
  await expect(page.getByRole("table")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Toggle navigation" }),
  ).toBeVisible();
  await page.evaluate(() => {
    window.addEventListener(
      "resize",
      () => {
        document.body.dataset.reportWidth = String(
          document.querySelector("main")?.clientWidth,
        );
      },
      { once: true },
    );
  });
  await page.setViewportSize({ width: 1440, height: 850 });
  await expect(page.locator("body")).toHaveAttribute(
    "data-report-width",
    /\d+/,
  );
  expect(
    Number(await page.locator("body").getAttribute("data-report-width")),
  ).toBeGreaterThan(1000);
});

test("a known zero and an unreported day stay separate in the weekly chart", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Workspace/ }).click();
  await page.getByRole("button", { name: "Add project" }).click();
  await page.getByLabel("Project name").fill("No clicks");
  await page
    .getByLabel("Website domain")
    .fill("no-clicks-" + Date.now() + ".example.org");
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("link", { name: "Connect Search Console" }).click();
  await page.getByRole("button", { name: "Import historical CSV" }).click();
  await page.getByLabel("Search Console CSV").setInputFiles({
    name: "Chart.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Date,Clicks,Impressions,Position\n2026-03-08,0,150,6"),
  });
  await page.getByRole("button", { name: "Import CSV" }).click();
  await page.getByRole("link", { name: "View overview" }).click();
  const days = page
    .getByRole("list", { name: "Clicks by weekday" })
    .getByRole("listitem");
  await expect(days).toHaveCount(7);
  await expect(days.filter({ hasText: "Sun" })).toContainText("0");
  await expect(days.filter({ hasText: "Sat" })).not.toContainText("0");
  await expect(days.filter({ hasText: "Sat" })).toContainText("—");
  await expect(days.filter({ hasText: "%" })).toHaveCount(0);
  const trend = page.getByRole("region", { name: "Clicks over time" });
  await expect(trend.getByText(/^\d+\.\d+$/)).toHaveCount(0);
  await expect(trend.getByText("0", { exact: true })).toBeVisible();
  await expect(page.getByText(/1 of 28 days reported/)).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Chart metric" }),
  ).toHaveAccessibleDescription(/1 of 28 days reported/);
});
