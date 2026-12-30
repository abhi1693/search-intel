import { expect, test } from "@playwright/test";
import { getListProjectsUrl } from "../src/lib/generated";

test("a new installation starts empty and waits for a real import", async ({
  page,
  request,
}) => {
  const projects = await request.get(getListProjectsUrl());
  expect(projects.ok()).toBe(true);
  expect(await projects.json()).toEqual([]);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Add your first project" }),
  ).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await page.getByLabel("Project name").fill("Workspace");
  await page.getByLabel("Website domain").fill("workspace.example.org");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(
    page.getByRole("heading", { name: "No search data yet" }),
  ).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Date range" })).toHaveCount(
    0,
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "No search data yet" }),
  ).toBeVisible();
  await expect(page.getByRole("img", { name: /Clicks over/ })).toHaveCount(0);
  await page.getByRole("link", { name: "Connectors" }).click();
  await expect(page.getByText(/google-client.json/)).toBeVisible();
  await page.getByText("Import historical CSV").click();
  const choose = page.getByRole("button", { name: "Choose CSV" });
  await expect(choose).toBeVisible();

  // Only the disposable browser test stack receives this import.
  const csv = [
    "Date,Clicks,Impressions,Position",
    ...Array.from(
      { length: 14 },
      (_, i) =>
        "2026-01-" +
        String(i + 1).padStart(2, "0") +
        "," +
        String(i + 1) +
        ",100,4",
    ),
  ].join("\n");
  const [picker] = await Promise.all([
    page.waitForEvent("filechooser"),
    choose.click(),
  ]);
  await picker.setFiles({
    name: "Chart.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await expect(
    page.getByText("Chart.csv", { exact: true }).last(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Import CSV" }).click();
  await expect(page.getByRole("status")).toContainText("14 days imported");
  await page.context().storageState({ path: "test-results/project.json" });
});
