import { expect, test, type Page } from "@playwright/test";
import { slots, undo, widgetsInRegions } from "./basic-helpers";
import {
  exportAs,
  lastCall,
  openGallery,
  showStep,
  skipEntities,
  storedDashboardFile,
  withoutRandomUuid,
} from "./helpers";

/**
 * The regions of a dashboard whose YAML has moved lines and split regions. Nothing makes them
 * in the editor yet, but it has to show them and to keep them where a change allows it.
 */

const FILE = "version-2-moved-and-split";
const WIDGETS = ["sensor-card_1", "", "", "", "", "sensor-card_2"];

const { layout: LAYOUT } = (
  JSON.parse(storedDashboardFile(FILE)) as {
    dashboard: { layout: Record<string, unknown> & { splits: unknown[] } };
  }
).dashboard;

const cell = (page: Page, row: number, column: number) =>
  page.getByRole("button", {
    name: `Cell in row ${row} and column ${column}`,
  });

const field = (page: Page, name: string) =>
  page.locator("ods-layout-panel").getByRole("spinbutton", { name });

const outlines = (page: Page) => page.locator("ods-region-layer .outline");

const dialog = (page: Page) => page.locator("ods-confirm-dialog");

/** The layout that the editor asked the backend to lay out last. */
const currentLayout = async (page: Page) =>
  (await lastCall(page, "opendisplay_studio/layout_frames"))?.layout;

test.beforeEach(async ({ page }) => {
  await withoutRandomUuid(page);
  await openGallery(page);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await (
    await chooser
  ).setFiles({
    name: "workshop.yaml",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(storedDashboardFile(FILE, "yaml")),
  });
  await skipEntities(page);
  await showStep(page, "Layout");
  await expect(outlines(page)).toHaveCount(6);
});

test("every region has its letter, its widget and its place", async ({
  page,
}) => {
  await expect(outlines(page).locator(".letter")).toHaveText([..."ABCDEF"]);
  // The parts of a split region have no size in cells.
  await expect(outlines(page).locator(".size")).toHaveCount(3);
  await expect(page.locator("ods-layout-panel")).toContainText("6 regions");
  expect(await widgetsInRegions(page)).toEqual(WIDGETS);

  const { text } = await exportAs(page, "JSON");
  expect(JSON.parse(text).dashboard.layout).toEqual(LAYOUT);
});

test("a widget moves by keyboard between the parts of a region", async ({
  page,
}) => {
  await showStep(page, "Widgets");
  await slots(page).nth(5).click();

  await page.keyboard.press("ArrowLeft");
  await expect(slots(page).nth(4)).toHaveClass(/selected/);
  await page.keyboard.press("ArrowUp");
  await expect(slots(page).nth(1)).toHaveClass(/selected/);

  await showStep(page, "Layout");
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
    "",
    "",
    "",
    "",
  ]);
});

test("double-clicking a split region makes it whole and keeps its widget", async ({
  page,
}) => {
  await cell(page, 1, 3).dblclick();

  await expect(outlines(page)).toHaveCount(4);
  expect(await currentLayout(page)).not.toHaveProperty("splits");
  expect(await currentLayout(page)).toHaveProperty("columnSizes", [2, 1, 3]);
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
    "",
    "",
  ]);

  await undo(page).click();
  await expect(outlines(page)).toHaveCount(6);
  expect(await currentLayout(page)).toEqual(LAYOUT);
});

test("joining takes the parts with it and names the widget without a place", async ({
  page,
}) => {
  await cell(page, 1, 1).click();
  await cell(page, 2, 3).click();
  await expect(dialog(page).getByRole("listitem")).toHaveText([
    "sensor-card_2 (Region F)",
  ]);
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  expect(await currentLayout(page)).toEqual(LAYOUT);

  await cell(page, 1, 3).click();
  await cell(page, 2, 3).click();

  await expect(outlines(page)).toHaveCount(4);
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
    "",
    "",
  ]);
});

test("another gap keeps everything, and more columns are equal again", async ({
  page,
}) => {
  await field(page, "Gap").fill("10");
  await field(page, "Gap").press("Enter");
  await expect.poll(() => currentLayout(page)).toEqual({ ...LAYOUT, gap: 10 });

  await field(page, "Columns").fill("4");
  await field(page, "Columns").press("Enter");

  await expect(outlines(page)).toHaveCount(8);
  const layout = await currentLayout(page);
  expect(layout).not.toHaveProperty("columnSizes");
  expect(layout).toMatchObject({ rowSizes: [5, 3], splits: LAYOUT.splits });
});

test("a gap without room for the parts is told, and undo brings them back", async ({
  page,
}) => {
  await field(page, "Gap").fill("64");
  await field(page, "Gap").press("Enter");
  await field(page, "Columns").fill("6");
  await field(page, "Columns").press("Enter");
  await field(page, "Rows").fill("6");
  await field(page, "Rows").press("Enter");

  await expect(page.locator("ha-alert[alert-type=error]")).toContainText(
    "The layout does not fit the display"
  );

  await undo(page).click();
  await undo(page).click();
  await undo(page).click();
  await expect(outlines(page)).toHaveCount(6);
  expect(await widgetsInRegions(page)).toEqual(WIDGETS);
});
