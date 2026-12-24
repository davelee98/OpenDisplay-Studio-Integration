import { expect, test, type Page } from "@playwright/test";
import {
  libraryItem,
  openDashboard,
  openGallery,
  openKitchen,
} from "./helpers";

/** What the backend says about a render is shown in the editor, never in the picture. */

const TOO_HIGH = "Kitchen: the content needs 40 px more height";

const warnAboutHeight = (page: Page, excess = 40) =>
  page.evaluate(
    (missing) =>
      window.__ODS_E2E__.setWarnings([
        {
          code: "content_overflow",
          itemId: "temperature",
          itemName: "Kitchen",
          axis: "height",
          available: 100,
          required: 100 + missing,
          excess: missing,
        },
      ]),
    excess
  );

const hint = (page: Page) =>
  page.locator("ods-inspector ha-alert.warning", { hasText: TOO_HIGH });

const narrowHint = (page: Page) =>
  page.locator(".narrow-warning", { hasText: TOO_HIGH });

test("says which widget has too little room, whatever is selected", async ({
  page,
}) => {
  await openGallery(page);
  await warnAboutHeight(page);
  await openDashboard(page, "Kitchen display");

  await expect(hint(page)).toBeVisible();
  await expect(narrowHint(page)).toBeHidden();

  await page.getByRole("treeitem", { name: /Kitchen/ }).click();
  await expect(hint(page)).toBeVisible();
});

test("puts the hint of a selected widget above its settings", async ({
  page,
}) => {
  await openGallery(page);
  await warnAboutHeight(page);
  await openDashboard(page, "Kitchen display");
  await page.getByRole("treeitem", { name: /Kitchen/ }).click();

  await expect(hint(page)).toHaveCount(1);
  const alert = await hint(page).boundingBox();
  const settings = await page
    .locator("ods-inspector .inspector-section")
    .first()
    .boundingBox();
  expect((alert?.y ?? 0) + (alert?.height ?? 0)).toBeLessThanOrEqual(
    settings?.y ?? 0
  );
});

test("keeps the hint with several elements selected", async ({ page }) => {
  await openGallery(page);
  await warnAboutHeight(page);
  await openDashboard(page, "Kitchen display");
  await libraryItem(page, "Rectangle").click();
  await page
    .getByRole("treeitem", { name: /Kitchen/ })
    .click({ modifiers: ["Shift"] });

  await expect(
    page.locator("ods-inspector").getByRole("heading", { name: "2 elements" })
  ).toBeVisible();
  await expect(hint(page)).toBeVisible();
});

test("marks the closed panel", async ({ page }) => {
  await openGallery(page);
  await warnAboutHeight(page);
  await openDashboard(page, "Kitchen display");
  await expect(hint(page)).toBeVisible();

  await page.getByRole("button", { name: "Collapse inspector" }).click();

  await expect(page.getByRole("img", { name: "1 hint" })).toBeVisible();
});

test("says it on a phone, which has no properties panel", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 812 });
  await openGallery(page);
  await warnAboutHeight(page);
  await openDashboard(page, "Kitchen display");

  await expect(narrowHint(page)).toBeVisible();
  await expect(hint(page)).toBeHidden();
});

const previewCount = (page: Page) =>
  page.evaluate(
    () =>
      window.__ODS_E2E__
        .calls()
        .filter((call) => call.type === "opendisplay_studio/compose_preview")
        .length
  );

/** Move the element and wait for its new picture. */
const moveKitchen = async (page: Page) => {
  const before = await previewCount(page);
  await page.locator("[data-item-id=temperature]").first().click();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => previewCount(page)).toBeGreaterThan(before);
  await page.waitForTimeout(100);
};

test("shows a hint on a phone without moving the canvas", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 812 });
  await openGallery(page);
  await openDashboard(page, "Kitchen display");
  const canvas = page.locator(".canvas");
  const before = await canvas.boundingBox();

  await warnAboutHeight(page);
  await moveKitchen(page);

  await expect(narrowHint(page)).toBeVisible();
  expect(await canvas.boundingBox()).toEqual(before);
});

test("lets the user close a hint on a phone until it comes back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 812 });
  await openGallery(page);
  await warnAboutHeight(page);
  await openDashboard(page, "Kitchen display");
  const anyHint = page.locator(".narrow-warning");

  await anyHint.getByRole("button", { name: "Dismiss alert" }).click();
  await expect(anyHint).toHaveCount(0);

  // Resizing changes only the pixels.
  await warnAboutHeight(page, 60);
  await moveKitchen(page);
  await expect(anyHint).toHaveCount(0);

  await page.evaluate(() => window.__ODS_E2E__.setWarnings([]));
  await moveKitchen(page);
  await warnAboutHeight(page);
  await moveKitchen(page);
  await expect(anyHint).toBeVisible();
});

test("shows a closed hint again in a copy of the dashboard", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const phone = { width: 390, height: 812 };
  const openCard = (name: string) => button(`Open dashboard ${name}`).click();
  await openGallery(page);
  await button("Open dashboard Kitchen display").hover();
  await button("Dashboard actions for Kitchen display").click();
  await page.getByRole("menuitem", { name: "Duplicate", exact: true }).click();
  await page.setViewportSize(phone);
  await warnAboutHeight(page);
  await openCard("Kitchen display");
  await narrowHint(page).getByRole("button", { name: "Dismiss alert" }).click();
  await expect(narrowHint(page)).toHaveCount(0);

  // At 390 px the way back to the dashboards lies outside the window.
  await page.setViewportSize({ width: 1440, height: 900 });
  await button("Dashboards").click();
  await openCard("Kitchen display copy");
  await page.setViewportSize(phone);

  await expect(narrowHint(page)).toBeVisible();
});

test("says it in the code view too", async ({ page }) => {
  await openGallery(page);
  await warnAboutHeight(page);
  await openDashboard(page, "Kitchen display");
  await expect(hint(page)).toBeVisible();

  await page.getByRole("button", { name: "Code", exact: true }).click();

  await expect(
    page.locator("ods-code-view ha-alert", { hasText: TOO_HIGH })
  ).toBeVisible();
});

test("shows nothing when everything fits", async ({ page }) => {
  await openKitchen(page);

  await expect(page.locator("ods-inspector .telemetry")).toBeVisible();
  await expect(page.locator("ods-inspector ha-alert.warning")).toHaveCount(0);
});

test("says it in the basic editor", async ({ page }) => {
  await openGallery(page);
  await warnAboutHeight(page);
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "New dashboard" });
  await dialog.getByRole("radio", { name: /Basic/ }).click();
  await dialog.getByRole("radio", { name: /Custom size/ }).click();
  await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Board");
  await dialog.getByRole("button", { name: "Create dashboard" }).click();

  await expect(hint(page)).toBeVisible();
});
