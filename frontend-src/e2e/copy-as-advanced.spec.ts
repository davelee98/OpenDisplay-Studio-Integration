import { expect, test, type Page } from "@playwright/test";
import {
  callCount,
  finishCommands,
  lastCall,
  onCommand,
  openDashboardMenu,
  openGallery,
} from "./helpers";

/** A basic dashboard in the list can be copied as an advanced one. */

const CREATE = "opendisplay_studio/create_dashboard";
const COPY = "Copy as Advanced";

const card = (page: Page, name: string) =>
  page.locator("ods-dashboard-card article").filter({
    has: page.getByRole("button", {
      name: `Open dashboard ${name}`,
      exact: true,
    }),
  });

const stored = (page: Page, name: string) =>
  page.evaluate(
    (wanted) =>
      window.__ODS_E2E__.dashboards().find((entry) => entry.name === wanted),
    name
  );

const backToList = (page: Page) =>
  page.getByRole("button", { name: "Dashboards", exact: true }).click();

/** A saved basic dashboard Hall with a widget in its second region, open in the editor. */
const openHall = async (page: Page) => {
  await openGallery(page);
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "New dashboard" });
  await dialog.getByRole("radio", { name: /Basic/ }).click();
  await dialog.getByRole("radio", { name: /Custom size/ }).click();
  await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Hall");
  await dialog.getByRole("button", { name: "Create dashboard" }).click();
  await page
    .locator("ods-basic-steps")
    .getByRole("button", { name: "Widgets", exact: true })
    .click();
  await page.getByRole("button", { name: "Region B", exact: true }).click();
  await page
    .locator("ods-library .catalog-item")
    .filter({ hasText: "Sensor card" })
    .click();
  await page.keyboard.press("Control+s");
  await expect(
    page
      .locator("ods-header")
      .getByRole("button", { name: "Save", exact: true })
  ).toBeDisabled();
};

const copyAsAdvanced = async (page: Page, name: string) => {
  const menu = await openDashboardMenu(page, name);
  await menu.getByRole("menuitem", { name: COPY, exact: true }).click();
};

test("makes an Advanced draft and leaves the Basic one as it is", async ({
  page,
}) => {
  await openHall(page);
  await page.getByRole("button", { name: "Set Ready" }).click();
  await page.keyboard.press("Control+s");
  await backToList(page);
  await expect(card(page, "Hall")).toContainText("Ready");
  const before = await stored(page, "Hall");

  await copyAsAdvanced(page, "Hall");

  await expect(card(page, "Hall copy")).toContainText("Advanced");
  await expect(card(page, "Hall copy")).toContainText("Draft");
  await expect(card(page, "Hall")).toContainText("Basic");
  expect(await stored(page, "Hall")).toEqual(before);
  const copy = await stored(page, "Hall copy");
  expect(copy?.layout).toBeUndefined();
  expect(copy?.items).toHaveLength(1);
  expect(copy?.items[0]).not.toHaveProperty("region");
  expect(await lastCall(page, CREATE)).toMatchObject({ as_advanced: true });
});

test("the copy opens in the Advanced editor, where the widget can be moved", async ({
  page,
}) => {
  await openHall(page);
  await backToList(page);
  await copyAsAdvanced(page, "Hall");
  await card(page, "Hall copy")
    .getByRole("button", { name: "Open dashboard Hall copy" })
    .click();

  await expect(page.locator("ods-basic-steps")).toHaveCount(0);
  await page.locator(".selection[data-item-id]").click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Control+s");

  const original = await stored(page, "Hall");
  const frameOf = (dashboard: typeof original) => {
    const item = dashboard?.items[0];
    return item?.kind === "widget" ? item.frame : undefined;
  };
  await expect
    .poll(async () => frameOf(await stored(page, "Hall copy"))?.x)
    .toBe((frameOf(original)?.x ?? 0) + 1);
});

test("only a Basic dashboard has the action", async ({ page }) => {
  await openGallery(page);
  const menu = await openDashboardMenu(page, "Kitchen display");

  await expect(menu.getByRole("menuitem", { name: "Duplicate" })).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: COPY })).toHaveCount(0);
});

test("a second copy has a name of its own", async ({ page }) => {
  await openHall(page);
  await backToList(page);
  await copyAsAdvanced(page, "Hall");
  await expect(card(page, "Hall copy")).toBeVisible();
  await copyAsAdvanced(page, "Hall");

  await expect(card(page, "Hall copy 2")).toContainText("Advanced");
});

test("unsaved changes stay in the open dashboard and are not copied", async ({
  page,
}) => {
  await openHall(page);
  const name = page.getByLabel("Dashboard name");
  await name.fill("Not saved");
  await name.blur();
  await backToList(page);

  await copyAsAdvanced(page, "Hall");

  await expect(card(page, "Hall copy")).toBeVisible();
  await card(page, "Hall")
    .getByRole("button", { name: "Open dashboard Hall", exact: true })
    .click();
  await expect(name).toHaveValue("Not saved");
});

test("a failed copy says so in the list", async ({ page }) => {
  await openHall(page);
  await backToList(page);
  await onCommand(page, CREATE, "refuse");

  await copyAsAdvanced(page, "Hall");

  await expect(page.getByText("dashboard limit reached")).toBeVisible();
  expect(await stored(page, "Hall copy")).toBeUndefined();
});

test("a copy on its way is not made twice", async ({ page }) => {
  await openHall(page);
  await backToList(page);
  await onCommand(page, CREATE, "wait");
  const before = await callCount(page, CREATE);
  await copyAsAdvanced(page, "Hall");
  await copyAsAdvanced(page, "Hall");
  await finishCommands(page);

  await expect(card(page, "Hall copy")).toBeVisible();
  expect(await callCount(page, CREATE)).toBe(before + 1);
});
