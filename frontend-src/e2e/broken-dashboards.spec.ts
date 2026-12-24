import { expect, test, type Page } from "@playwright/test";
import { lastCall, openGallery, openKitchen } from "./helpers";

/** A stored dashboard that stops validating: shown as broken, never opened, never lost. */

const REASON = "widget.options.greeting is not an option of hello";

const breakKitchen = (page: Page, error?: string) =>
  page.evaluate(
    (message) => window.__ODS_E2E__.breakDashboard("demo", message),
    error
  );

const reloadWidgets = async (page: Page) => {
  await page.getByRole("button", { name: "Open settings" }).click();
  await page.getByRole("tab", { name: "Widgets" }).click();
  await page.getByRole("button", { name: "Reload widgets" }).click();
  await expect
    .poll(() => lastCall(page, "opendisplay_studio/reload_widgets"))
    .toBeDefined();
  await page.getByRole("button", { name: "Back to dashboards" }).click();
};

const brokenCard = (page: Page) =>
  page.getByRole("button", {
    name: "What is wrong with Kitchen display",
    exact: true,
  });

const kitchenCard = (page: Page) =>
  page.getByRole("button", {
    name: "Open dashboard Kitchen display",
    exact: true,
  });

const explanation = (page: Page) =>
  page.getByRole("dialog", { name: "This dashboard cannot be opened" });

test.beforeEach(async ({ page }) => {
  await openGallery(page);
  await breakKitchen(page, REASON);
  await reloadWidgets(page);
});

test("a broken dashboard says why and cannot be opened or changed", async ({
  page,
}) => {
  const card = page.locator("ods-broken-card");
  await expect(card).toContainText("Kitchen display");
  await expect(card).toContainText("Broken");
  await expect(card).toContainText("Cannot be opened");
  await expect(card).toContainText(REASON);
  await expect(page.getByText("2 dashboards · 1 broken")).toBeVisible();
  await expect(kitchenCard(page)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Dashboard actions for Kitchen display" })
  ).toHaveCount(0);

  await brokenCard(page).click();

  await expect(explanation(page)).toContainText(REASON);
  await expect(explanation(page)).toContainText("Nothing is lost");
  await expect(explanation(page)).toContainText("Reload widgets");
  await page.keyboard.press("Escape");
  await expect(explanation(page)).toHaveCount(0);
});

test("the original record can be exported", async ({ page }) => {
  await brokenCard(page).click();
  const download = page.waitForEvent("download");
  await explanation(page)
    .getByRole("button", { name: "Export exact copy" })
    .click();

  const saved = await download;
  expect(saved.suggestedFilename()).toBe("kitchen-display.json");
  const chunks: Buffer[] = [];
  for await (const chunk of await saved.createReadStream()) {
    chunks.push(Buffer.from(chunk));
  }
  const [stored] = await page.evaluate(() => window.__ODS_E2E__.dashboards());
  expect(JSON.parse(Buffer.concat(chunks).toString("utf-8"))).toEqual(stored);
});

const CHANGED = "This dashboard was changed or deleted somewhere else.";

test("a failed export says so in the dialog", async ({ page }) => {
  await brokenCard(page).click();
  await breakKitchen(page);
  await explanation(page)
    .getByRole("button", { name: "Export exact copy" })
    .click();

  await expect(explanation(page)).toContainText(CHANGED);

  await page.keyboard.press("Escape");
  await brokenCard(page).click();
  await expect(explanation(page)).toBeVisible();
  await expect(explanation(page)).not.toContainText(CHANGED);
});

test("a failed deletion says so in the dialog", async ({ page }) => {
  await brokenCard(page).click();
  await explanation(page)
    .getByRole("button", { name: "Delete dashboard" })
    .click();
  await page.evaluate(() => window.__ODS_E2E__.deleteElsewhere("demo"));
  const confirm = page.getByRole("dialog", { name: "Delete dashboard?" });
  await confirm.getByRole("button", { name: "Delete dashboard" }).click();

  await expect(confirm).toContainText(CHANGED);
});

test("deleting a broken dashboard asks first", async ({ page }) => {
  await brokenCard(page).click();
  await explanation(page)
    .getByRole("button", { name: "Delete dashboard" })
    .click();
  const confirm = page.getByRole("dialog", { name: "Delete dashboard?" });
  await expect(confirm).toContainText("Kitchen display");
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(brokenCard(page)).toBeVisible();

  await brokenCard(page).click();
  await explanation(page)
    .getByRole("button", { name: "Delete dashboard" })
    .click();
  await confirm.getByRole("button", { name: "Delete dashboard" }).click();

  await expect(brokenCard(page)).toHaveCount(0);
  await expect(page.getByText("2 dashboards", { exact: true })).toBeVisible();
  expect(
    await lastCall(page, "opendisplay_studio/delete_dashboard")
  ).toMatchObject({ dashboard_id: "demo" });
});

test("a dashboard comes back by itself when a reload finds it valid again", async ({
  page,
}) => {
  await breakKitchen(page);
  await reloadWidgets(page);

  await expect(page.locator("ods-broken-card")).toHaveCount(0);
  await kitchenCard(page).click();
  await expect(
    page.getByAltText("Authoritative rendered display preview")
  ).toBeVisible();
});

test("saving a valid edit of an open dashboard repairs it", async ({
  page,
}) => {
  await breakKitchen(page);
  await reloadWidgets(page);
  await openKitchen(page);
  await breakKitchen(page, REASON);
  await page
    .locator("ods-library")
    .getByRole("button", { name: "Reload widgets" })
    .click();
  await page.getByRole("textbox", { name: "Dashboard name" }).fill("Repaired");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();

  await expect(
    page.getByRole("button", { name: "Open dashboard Repaired", exact: true })
  ).toBeVisible();
  await expect(page.locator("ods-broken-card")).toHaveCount(0);
});
