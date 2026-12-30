import { writeFile } from "node:fs/promises";
import { getSearchConsoleUrl } from "../src/lib/generated";
import { expect, test } from "@playwright/test";

test("Search Console is a recurring source even before local setup", async ({
  page,
}) => {
  await page.goto("/sources");
  await expect(
    page.getByRole("heading", { name: "Google Search Console" }),
  ).toBeVisible();
  await expect(page.getByText(/syncs daily/i)).toBeVisible();
  await expect(page.getByText(/google-client.json/)).toBeVisible();
  await expect(
    page.getByText(/localhost:.*\/api\/gsc\/callback/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Import CSV" }),
  ).not.toBeVisible();
  await page.setViewportSize({ width: 320, height: 720 });
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("OAuth errors are explained once without leaking callback parameters", async ({
  page,
}) => {
  await page.goto("/sources?gsc=invalid_state");
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    /expired/i,
  );
  await expect(page).toHaveURL(/\/sources$/);
  await page.reload();
  await expect(page.getByText(/google-client.json/)).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
});

test("Google consent starts a persistent sync and supports refresh and disconnect", async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(45_000);
  const file = process.env.GSC_TEST_CLIENT;
  if (!file) throw new Error("Use the disposable Compose browser suite");
  const callback =
    "http://localhost:" + process.env.API_PORT + "/api/gsc/callback";
  await page.goto("/sources");
  await page.getByRole("button", { name: /Workspace/ }).click();
  await page.getByRole("button", { name: "Add project" }).click();
  await page.getByLabel("Project name").fill("Automatic");
  await page.getByLabel("Website domain").fill("sync.example.org");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("button", { name: /Automatic/ })).toBeVisible();
  const id = await page.evaluate(() => localStorage.getItem("project"));
  if (!id) throw new Error("The new project should be selected");
  await expect(page.getByText(callback)).toBeVisible();
  await writeFile(
    file,
    JSON.stringify({
      web: {
        client_id: "client.apps.googleusercontent.com",
        client_secret: "private-client",
        redirect_uris: [callback],
      },
    }),
    { flag: "wx" },
  );
  // Read the real 303 and set-cookie. Replace only the external consent page.
  await page.route("**/api/projects/*/gsc/authorize", async (route) => {
    const response = await route.fetch({ maxRedirects: 0 });
    expect(response.status()).toBe(303);
    const consent = new URL(response.headers().location);
    expect(consent.host).toBe("accounts.google.com");
    expect(consent.searchParams.get("redirect_uri")).toBe(callback);
    expect(consent.searchParams.get("access_type")).toBe("offline");
    expect(consent.searchParams.get("state")).toBeTruthy();
    const cookie = response.headers()["set-cookie"];
    expect(cookie).toBeTruthy();
    const url = new URL(callback);
    url.searchParams.set("state", consent.searchParams.get("state")!);
    url.searchParams.set("code", "one-use");
    // WebKit cannot fulfill a synthetic 303. Keep the server cookie and let
    // the browser follow a local consent link to the real callback.
    await route.fulfill({
      contentType: "text/html",
      headers: { "set-cookie": cookie, "cache-control": "no-store" },
      body:
        '<a href="' +
        url.href.replaceAll("&", "&amp;") +
        '">Allow read-only access</a>',
    });
  });
  const signIn = page.getByRole("link", {
    name: "Connect Google Search Console",
  });
  await expect(signIn).toBeVisible({ timeout: 9000 });
  await page.evaluate(() => localStorage.removeItem("project"));
  await signIn.click();
  await page.getByRole("link", { name: "Allow read-only access" }).click();
  const property = page.getByRole("combobox", {
    name: "Search Console property",
  });
  await expect(property).toBeVisible();
  await expect(page).toHaveURL(/\/sources$/);
  await expect(page.getByRole("button", { name: /Automatic/ })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start daily sync" }),
  ).toBeDisabled();
  await property.focus();
  await property.press("ArrowDown");
  await expect(
    page.getByRole("listbox", { name: "Search Console property" }),
  ).toBeVisible();
  await property.press("Escape");
  await expect(property).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Start daily sync" }),
  ).toBeDisabled();
  await property.click();
  await page
    .getByRole("option", { name: "https://sync.example.org/", exact: true })
    .click();
  await expect(property).toContainText("https://sync.example.org/");
  await page.getByRole("button", { name: "Start daily sync" }).click();
  await expect(property).not.toBeVisible();
  await page.close();

  // There is no open page to drive the import. The worker must advance the job.
  await expect
    .poll(
      async () => {
        const status = await request.get(getSearchConsoleUrl(id));
        return (await status.json()).status;
      },
      { timeout: 12000 },
    )
    .toBe("active");
  const returning = await context.newPage();
  await returning.goto("/");
  const clicks = returning.getByRole("button", { name: /Clicks/ });
  await expect(clicks).toContainText("3");
  await returning.getByRole("link", { name: "Connectors" }).click();
  await expect(returning.getByText("Next sync")).toBeVisible();
  await expect(returning.getByText("1 day of data")).toBeVisible();
  await expect(returning.getByText("Import historical CSV")).toHaveCount(0);
  await returning.getByRole("button", { name: "Sync now" }).click();
  await returning.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(clicks).toContainText("4", { timeout: 12000 });
  await returning.getByRole("link", { name: "Connectors" }).click();
  await returning.getByRole("button", { name: "Sync now" }).click();
  await returning.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(returning.getByRole("status")).toContainText(
    "Daily sync has stopped",
    { timeout: 10000 },
  );
  await expect(clicks).toContainText("4");
  await returning.getByRole("link", { name: "Check connection" }).click();
  await expect(
    returning.getByRole("link", { name: "Reconnect Google" }),
  ).toBeVisible();
  await returning.getByRole("button", { name: "Disconnect" }).click();
  const confirm = returning.getByRole("dialog", {
    name: "Disconnect Search Console?",
  });
  await expect(confirm).toContainText("keep the imported history");
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(confirm).toHaveCount(0);
  await expect(
    returning.getByRole("link", { name: "Reconnect Google" }),
  ).toBeVisible();
  await returning.getByRole("button", { name: "Disconnect" }).click();
  await confirm.getByRole("button", { name: "Disconnect" }).click();
  await expect(
    returning.getByText("Not connected", { exact: true }),
  ).toBeVisible();
  await expect(returning.getByText("1 day of data")).toBeVisible();
  await expect(returning.getByText("Next sync")).toHaveCount(0);
});
