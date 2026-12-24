import { expect, test, type Page } from "@playwright/test";
import { openDashboard, openGallery, openKitchen } from "./helpers";

/** What the backend says about a render is shown in the editor, never in the picture. */

const TOO_HIGH = "Kitchen: the content needs 40 px more height";

const warnAboutHeight = (page: Page) =>
  page.evaluate(() =>
    window.__ODS_E2E__.setWarnings([
      {
        code: "content_overflow",
        itemId: "temperature",
        itemName: "Kitchen",
        axis: "height",
        available: 100,
        required: 140,
        excess: 40,
      },
    ])
  );

const hint = (page: Page) =>
  page.locator("ods-inspector ha-alert.warning", { hasText: TOO_HIGH });

test("says which widget has too little room, whatever is selected", async ({
  page,
}) => {
  await openGallery(page);
  await warnAboutHeight(page);
  await openDashboard(page, "Kitchen display");

  await expect(hint(page)).toBeVisible();

  await page.getByRole("treeitem", { name: /Kitchen/ }).click();
  await expect(hint(page)).toBeVisible();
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
