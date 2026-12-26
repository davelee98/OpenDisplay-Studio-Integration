import { expect, test, type Page } from "@playwright/test";
import {
  conflictDialog,
  saveElsewhere,
  slots,
  undo,
  widgetsInRegions,
} from "./basic-helpers";
import {
  expectFocusStaysIn,
  finishCommands,
  importFile,
  onCommand,
  openDashboardMenu,
  openWithWidgets,
  showEntities,
  showStep,
  skipEntities,
  storedDashboardFile,
} from "./helpers";

/** What happens to the widgets of a basic dashboard when its layout changes. */

const dialog = (page: Page) => page.locator("ods-confirm-dialog");

const field = (page: Page, name: string) =>
  page.locator("ods-layout-panel").getByRole("spinbutton", { name });

const layout = (page: Page, name: string) =>
  page.locator("ods-layout-panel").getByRole("radio", { name, exact: true });

const cell = (page: Page, row: number, column: number) =>
  page.getByRole("button", {
    name: `Cell in row ${row} and column ${column}`,
  });

test("widgets that fit move in reading order without a question", async ({
  page,
}) => {
  // The first widget is put into the last region.
  await openWithWidgets(page, "DB");

  await layout(page, "Three rows").click();

  await expect(dialog(page)).toHaveCount(0);
  await expect(layout(page, "Three rows")).toBeChecked();
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_2",
    "sensor-card_1",
    "",
  ]);
  await undo(page).click();
  expect(await widgetsInRegions(page)).toEqual([
    "",
    "sensor-card_2",
    "",
    "sensor-card_1",
  ]);
});

test("the widgets that do not fit are named first, and cancel changes nothing", async ({
  page,
}) => {
  await openWithWidgets(page, "ABCD");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await layout(page, "Two columns").focus();

  await page.keyboard.press("Enter");

  await expect(dialog(page)).toContainText("2 widgets do not fit");
  await expect(dialog(page).getByRole("listitem")).toHaveText([
    "sensor-card_3 (Region C)",
    "sensor-card_4 (Region D)",
  ]);
  await expectFocusStaysIn(page, "ods-confirm-dialog");
  await page.keyboard.press("Escape");

  await expect(dialog(page)).toHaveCount(0);
  await expect(layout(page, "Two columns")).toBeFocused();
  await expect(layout(page, "Two by two")).toBeChecked();
  await expect(
    page.getByRole("button", { name: "Save", exact: true })
  ).toBeDisabled();
  // The last undo step is still the one that added the fourth widget.
  await undo(page).click();
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
    "sensor-card_3",
    "",
  ]);
});

test("after confirming, one undo step brings every widget back", async ({
  page,
}) => {
  await openWithWidgets(page, "ABCD");

  await layout(page, "One region").click();
  await expect(dialog(page).getByRole("listitem")).toHaveCount(3);
  await dialog(page).getByRole("button", { name: "Change layout" }).click();

  await expect(layout(page, "One region")).toBeChecked();
  expect(await widgetsInRegions(page)).toEqual(["sensor-card_1"]);
  await undo(page).click();
  await expect(layout(page, "Two by two")).toBeChecked();
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
    "sensor-card_3",
    "sensor-card_4",
  ]);
});

test("a number asks once it is entered, and cancel shows the old one", async ({
  page,
}) => {
  await openWithWidgets(page, "ABCD");
  const columns = field(page, "Columns");

  await columns.fill("1");
  await expect(dialog(page)).toHaveCount(0);
  await columns.press("Enter");
  await expect(dialog(page).getByRole("listitem")).toHaveText([
    "sensor-card_2 (Region B)",
    "sensor-card_4 (Region D)",
  ]);
  await dialog(page).getByRole("button", { name: "Cancel" }).click();

  await expect(columns).toHaveValue("2");
  await expect(columns).toBeFocused();
  await expect(page.locator("ods-region-layer .cell")).toHaveCount(4);
  // Leaving the field asks nothing again.
  await field(page, "Rows").focus();
  await expect(dialog(page)).toHaveCount(0);

  await columns.fill("1");
  await columns.press("Enter");
  await dialog(page).getByRole("button", { name: "Change layout" }).click();
  await expect(columns).toHaveValue("1");
  await expect(page.locator("ods-region-layer .cell")).toHaveCount(2);
});

test("an empty or impossible number does not take widgets away", async ({
  page,
}) => {
  await openWithWidgets(page, "A");
  const columns = field(page, "Columns");

  await columns.fill("");
  await columns.press("Enter");
  await expect(columns).toHaveValue("2");

  await columns.fill("99");
  await columns.press("Enter");
  await expect(columns).toHaveValue("12");
});

test("a smaller grid leaves widgets alone whose region is still there", async ({
  page,
}) => {
  await openWithWidgets(page, "BC");

  await field(page, "Columns").fill("1");
  await field(page, "Columns").press("Enter");

  await expect(dialog(page)).toHaveCount(0);
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
  ]);
});

test("joining regions moves a widget to a free one, and asks when there is none", async ({
  page,
}) => {
  await openWithWidgets(page, "ABC");

  await cell(page, 1, 1).click();
  await cell(page, 1, 2).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_3",
    "sensor-card_2",
  ]);

  await cell(page, 2, 1).click();
  await cell(page, 2, 2).click();
  await expect(dialog(page)).toContainText("One widget does not fit");
  await expect(dialog(page).getByRole("listitem")).toHaveText([
    "sensor-card_2 (Region C)",
  ]);
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator("ods-region-layer .outline")).toHaveCount(3);
});

test("the selected region follows its widget, also after an undo", async ({
  page,
}) => {
  await openWithWidgets(page, "D");
  const inspector = page.locator("ods-inspector");
  const selected = page.locator("ods-region-layer .outline.selected");
  await expect(selected).toContainText("D");

  await layout(page, "Two rows").click();
  await expect(inspector).toContainText("sensor-card_1");
  await expect(selected).toContainText("A");

  await undo(page).click();
  await expect(inspector).toContainText("sensor-card_1");
  await expect(selected).toContainText("D");
});

test("a phone shows the whole question", async ({ page }) => {
  await openWithWidgets(page, "ABCD");
  await page.setViewportSize({ width: 360, height: 640 });
  await page.getByRole("tab", { name: "Layout" }).click();

  await layout(page, "One region").click();

  await expect(dialog(page).getByRole("listitem").last()).toBeInViewport();
  await expect(
    dialog(page).getByRole("button", { name: "Change layout" })
  ).toBeInViewport({ ratio: 1 });
  expect(
    await dialog(page)
      .locator(".dialog")
      .evaluate((element) => element.scrollWidth <= element.clientWidth)
  ).toBe(true);
});

test("the question says which widgets go to a screen reader too", async ({
  page,
}) => {
  await openWithWidgets(page, "ABC");

  await layout(page, "Two columns").click();

  const question = page.getByRole("dialog", {
    name: "One widget does not fit",
  });
  await expect(question).toHaveAccessibleDescription(
    /This widget will be removed\..*sensor-card_3 \(Region C\)/
  );
});

test("a low screen shows both buttons below a long list", async ({ page }) => {
  await openWithWidgets(page, "ABCD");
  for (const name of ["Columns", "Rows"]) {
    await field(page, name).fill("4");
    await field(page, name).press("Enter");
  }
  await showStep(page, "Widgets");
  const card = page
    .locator("ods-library .catalog-item")
    .filter({ hasText: "Sensor card" });
  for (let added = 4; added < 12; added += 1) await card.click();
  await expect(page.locator("ods-region-layer .slot:not(.empty)")).toHaveCount(
    12
  );
  await showStep(page, "Layout");
  await page.setViewportSize({ width: 740, height: 360 });
  await page.getByRole("tab", { name: "Layout" }).click();

  await layout(page, "One region").click();

  await expect(dialog(page).getByRole("listitem")).toHaveCount(11);
  const box = await dialog(page).locator(".dialog").boundingBox();
  const footer = await dialog(page).locator("footer").boundingBox();
  if (!box || !footer) throw new Error("The dialog is not visible");
  expect(footer.y + footer.height).toBeLessThanOrEqual(box.y + box.height);
  await dialog(page).getByRole("listitem").last().scrollIntoViewIfNeeded();
  await expect(dialog(page).getByRole("listitem").last()).toBeInViewport({
    ratio: 1,
  });
  await expect(
    dialog(page).getByRole("button", { name: "Change layout" })
  ).toBeInViewport({ ratio: 1 });
});

test("the old regions stay until the backend has placed the new ones", async ({
  page,
}) => {
  await openWithWidgets(page, "A");
  const outlines = page.locator("ods-region-layer .outline");
  await page.evaluate(() => window.__ODS_E2E__.holdLayoutFrames());

  await layout(page, "Three rows").click();
  await expect(layout(page, "Three rows")).toBeChecked();
  await expect(outlines).toHaveCount(4);

  // Also on the Widgets tab, where the region of the widget is not shown as empty.
  await showStep(page, "Widgets");
  await expect(slots(page)).toHaveCount(4);
  await expect(page.locator("ods-region-layer .slot.empty")).toHaveCount(3);
  await slots(page).last().click();
  await showStep(page, "Layout");

  await page.evaluate(() => window.__ODS_E2E__.releaseLayoutFrames());
  await expect(outlines).toHaveCount(3);
});

test("the old cells take no clicks until the backend has placed the new ones", async ({
  page,
}) => {
  await openWithWidgets(page, "");
  await page.evaluate(() => window.__ODS_E2E__.holdLayoutFrames());
  await layout(page, "Two columns").click();
  await expect(layout(page, "Two columns")).toBeChecked();

  await cell(page, 2, 2).click();
  await cell(page, 2, 2).dblclick();
  await page.evaluate(() => window.__ODS_E2E__.releaseLayoutFrames());
  await expect(page.locator("ods-region-layer .cell")).toHaveCount(2);
  await cell(page, 1, 1).click();

  // This is the first corner of a region, not the second.
  await expect(page.locator("ods-region-layer .cell.corner")).toHaveCount(1);
  await expect(page.locator("ods-region-layer .outline")).toHaveCount(2);
  await expect(layout(page, "Two columns")).toBeChecked();
});

test("a widget can be added before the backend has placed the new regions", async ({
  page,
}) => {
  await openWithWidgets(page, "");
  await page.evaluate(() => window.__ODS_E2E__.holdLayoutFrames());
  await layout(page, "Two columns").click();
  await showStep(page, "Widgets");

  await page
    .locator("ods-library .catalog-item")
    .filter({ hasText: "Sensor card" })
    .click();
  await page.evaluate(() => window.__ODS_E2E__.releaseLayoutFrames());

  await expect(page.locator("ods-region-layer .slot:not(.empty)")).toHaveCount(
    1
  );
});

test("a changed layout is saved in place of a newer version, and undo still works", async ({
  page,
}) => {
  await openWithWidgets(page, "ABC");
  await layout(page, "Two columns").click();
  await dialog(page).getByRole("button", { name: "Change layout" }).click();
  await expect(layout(page, "Two columns")).toBeChecked();
  await saveElsewhere(page);

  await page.keyboard.press("Control+s");
  await conflictDialog(page)
    .getByRole("button", { name: /^Overwrite/ })
    .click();

  await expect(conflictDialog(page)).toHaveCount(0);
  const hall = await page.evaluate(() =>
    window.__ODS_E2E__.dashboards().find(({ name }) => name === "Hall")
  );
  expect(hall?.layout?.regions).toHaveLength(2);
  expect(hall?.items).toHaveLength(2);
  await undo(page).click();
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
    "sensor-card_3",
    "",
  ]);
});

test("the question goes away with the version of the dashboard it was about", async ({
  page,
}) => {
  await openWithWidgets(page, "ABC");
  await onCommand(page, "opendisplay_studio/update_dashboard", "wait");
  await saveElsewhere(page);
  await page.keyboard.press("Control+s");
  await layout(page, "Two columns").click();
  await expect(dialog(page)).toHaveCount(1);

  await finishCommands(page);
  await conflictDialog(page)
    .getByRole("button", { name: /^Open the newer version/ })
    .click();

  await expect(conflictDialog(page)).toHaveCount(0);
  await expect(dialog(page)).toHaveCount(0);
  await expect(layout(page, "Two by two")).toBeChecked();
});

test("the question goes away when a file replaces the widgets it was about", async ({
  page,
}) => {
  await openWithWidgets(page, "ABC");
  await onCommand(page, "opendisplay_studio/prepare_import", "wait");
  await importFile(page, storedDashboardFile("version-2-basic"));
  await layout(page, "One region").click();
  await expect(dialog(page)).toHaveCount(1);

  await finishCommands(page);
  await showEntities(page);
  await skipEntities(page);
  // Putting the content in uses the same command as reading the file.
  await finishCommands(page);

  await expect(page.locator("ods-import-dialog")).toHaveCount(0);
  await expect(dialog(page)).toHaveCount(0);
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
    "",
    "",
  ]);
});

test("the question goes away with the version before an earlier one came back", async ({
  page,
}) => {
  await openWithWidgets(page, "ABC");
  await page.keyboard.press("Control+s");
  await expect(
    page
      .locator("ods-header")
      .getByRole("button", { name: "Save", exact: true })
  ).toBeDisabled();
  await layout(page, "Two columns").click();
  await expect(dialog(page)).toHaveCount(1);
  // The question covers this button, so a pointer cannot reach it.
  await page
    .getByRole("button", { name: "Dashboards", exact: true })
    .dispatchEvent("click");
  const menu = await openDashboardMenu(page, "Hall");
  await menu.getByRole("menuitem", { name: "Earlier versions" }).click();
  const versions = page.locator("ods-versions-dialog");
  await versions
    .getByRole("button", { name: /^Go back to this version/ })
    .click();
  await expect(versions.getByRole("status")).toBeVisible();
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Open dashboard Hall", exact: true })
    .click();
  await expect(layout(page, "Two by two")).toBeChecked();

  await expect(dialog(page)).toHaveCount(0);
  expect(await widgetsInRegions(page)).toEqual(["", "", "", ""]);
});
