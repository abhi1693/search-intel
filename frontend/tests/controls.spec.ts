import { expect, test } from "@playwright/test";

test("the project switcher accepts arrow keys and Escape inside the drawer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  const drawer = page.getByRole("dialog", { name: "Navigation" });
  const picker = drawer.getByRole("button", { name: /Workspace/ });
  await picker.press("ArrowUp");
  const add = drawer.getByRole("button", { name: "Add project" });
  await expect(add).toBeFocused();
  await add.press("ArrowUp");
  await expect(add).not.toBeFocused();
  await page.keyboard.press("Escape");
  await expect(add).toBeHidden();
  await expect(picker).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
});

test("a modified click leaves the drawer open in the original tab", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  const drawer = page.getByRole("dialog", { name: "Navigation" });
  const keywords = drawer.getByRole("link", { name: "Keywords" });
  await keywords.click({ modifiers: ["ControlOrMeta"] });
  await expect(drawer).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await keywords.press("Enter");
  await expect(page).toHaveURL(/\/search\/keywords$/);
  await expect(drawer).toBeHidden();
});

test("keyboard users can cycle the range, accept with Tab and jump to a duration", async ({
  page,
}) => {
  await page.goto("/");
  const range = page.getByRole("combobox", { name: "Date range" });
  await range.focus();
  await range.press("Enter");
  await range.press("ArrowDown");
  await range.press("ArrowUp");
  await range.press("ArrowUp");
  await range.press("Tab");
  await expect(range).toContainText("Last 7 days");
  await expect(range).not.toBeFocused();
  await range.focus();
  await range.press("9");
  await range.press("Enter");
  await expect(
    page.getByRole("img", { name: /Clicks over 90 days/ }),
  ).toBeVisible();
  await expect(range).toHaveText("Last 90 days");
});

test("focus stays in the project dialog until it is dismissed", async ({
  page,
}) => {
  await page.goto("/");
  const selector = page.getByRole("button", {
    name: /workspace\.example\.org/i,
  });
  await selector.focus();
  await selector.press("Enter");
  const add = page.getByRole("button", { name: "Add project" });
  await expect(add).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(add).toHaveCount(0);
  await expect(selector).toBeFocused();
  await selector.press("Enter");
  await add.click();
  const dialog = page.getByRole("dialog", { name: "Add project" });
  const close = dialog.getByRole("button", { name: "Close" });
  await expect(dialog.getByLabel("Project name")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(
    dialog.getByRole("button", { name: "Create project" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.mouse.click(8, 8);
  await expect(dialog).toHaveCount(0);
  await expect(selector).toBeFocused();
});

test("planned items explain their status on hover and focus without changing routes", async ({
  page,
}) => {
  await page.goto("/");
  const keywords = page.getByRole("link", { name: "Keywords", exact: true });
  await keywords.hover();
  const hint = page.getByRole("tooltip");
  await expect(hint).toHaveText("Planned");
  await hint.hover({ timeout: 1500 });
  await expect(hint).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(hint).toHaveCount(0);
  await page.mouse.move(600, 60);
  await keywords.focus();
  await expect(hint).toHaveText("Planned");
  await page.keyboard.press("Tab");
  await expect(keywords).not.toBeFocused();
  await expect(page).toHaveURL(/\/$/);
});

test("retry keeps the selected site when source details are unavailable", async ({
  page,
}) => {
  await page.route("**/api/projects/*/source", (route) =>
    route.fulfill({ status: 503, json: { detail: "Temporarily unavailable" } }),
  );
  await page.goto("/sources");
  const issue = page
    .getByRole("alert")
    .filter({ hasText: "Could not load source details" });
  await expect(issue).toBeVisible();
  await page.unrouteAll();
  await issue.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("link", { name: "Open overview" })).toBeVisible();
  await expect(issue).toHaveCount(0);
});

test("incomplete ranges explain coverage once for the whole report", async ({
  page,
}) => {
  await page.goto("/");
  const coverage = page.getByText(/14 of 28 days reported/);
  await expect(coverage).toHaveCount(1);
  await expect(coverage).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Chart metric" }),
  ).toHaveAccessibleDescription(/14 of 28 days reported/);
  await page.getByRole("combobox", { name: "Date range" }).click();
  await page.getByRole("option", { name: "Last 7 days" }).click();
  await expect(
    page.getByRole("img", { name: /Clicks over 7 days/ }),
  ).toBeVisible();
  await expect(coverage).toHaveCount(0);
  await page
    .getByRole("button", { name: "Previous 7 days", exact: true })
    .click();
  await expect(page.getByText("No data for the previous 7 days.")).toHaveCount(
    1,
  );
});
