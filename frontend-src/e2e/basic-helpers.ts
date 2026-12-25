import { expect, type Page } from "@playwright/test";
import { exportAs, openWithWidgets, showStep } from "./helpers";

/** Helpers shared by the specs that fill the regions of a basic dashboard. */

export const slots = (page: Page) => page.locator("ods-region-layer .slot");

export const undo = (page: Page) => page.getByRole("button", { name: /^Undo/ });

/** The name of the widget in each region, in the order of the letters; "" for an empty one. */
export const widgetsInRegions = async (page: Page): Promise<string[]> => {
  await showStep(page, "Widgets");
  const names: string[] = [];
  for (const slot of await slots(page).all()) {
    await slot.click();
    const label = slot.locator(".slot-label");
    names.push((await label.count()) > 0 ? await label.innerText() : "");
  }
  await showStep(page, "Layout");
  return names;
};

/** Somebody else saves the open dashboard, as it was when it was made. */
export const saveElsewhere = (page: Page) =>
  page.evaluate(() => {
    const { dashboards, saveElsewhere: saveChanges } = window.__ODS_E2E__;
    const hall = dashboards().find(({ name }) => name === "Hall");
    if (!hall) throw new Error("Hall is not stored");
    saveChanges(hall.id, { status: "ready" });
  });

export const conflictDialog = (page: Page) =>
  page.locator("ods-conflict-dialog");

/** The cell of the grid on the Layout tab, counted from 1. */
export const cell = (page: Page, row: number, column: number) =>
  page.getByRole("button", { name: `Cell in row ${row} and column ${column}` });

export const divider = (page: Page, name: string) =>
  page.getByRole("separator", { name });

export const middleLine = (page: Page) =>
  divider(page, "Line between columns 1 and 2");

/** What stands in the regions on the Layout tab, such as their pixels. */
export const sizes = (page: Page) =>
  page.locator("ods-region-layer .outline .size").allInnerTexts();

/** The layout that is stored in an exported file. */
export const exportedLayout = async (page: Page) => {
  const { text } = await exportAs(page, "JSON");
  return JSON.parse(text).dashboard.layout;
};

/** How many screen pixels a pixel of the display has. */
export const zoomOf = (page: Page): Promise<number> =>
  page
    .locator("ods-region-layer")
    .evaluate(
      (layer) =>
        layer.getBoundingClientRect().width / (layer as HTMLElement).offsetWidth
    );

/** Takes a line and moves the pointer by display pixels, without letting go. */
export const hold = async (page: Page, name: string, dx: number, dy = 0) => {
  const box = await divider(page, name).locator(".piece").first().boundingBox();
  if (!box) throw new Error(`${name} is not visible`);
  // Not in the middle, where another line can cross it.
  const x = box.x + box.width / (dy === 0 ? 2 : 4);
  const y = box.y + box.height / (dy === 0 ? 4 : 2);
  const zoom = await zoomOf(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx * zoom, y + dy * zoom, { steps: 8 });
};

/** Two by two regions on 800 x 480 pixels, with nothing around them. */
export const openGrid = async (page: Page, letters = "") => {
  await openWithWidgets(page, letters);
  const padding = page
    .locator("ods-layout-panel")
    .getByRole("spinbutton", { name: "padding" });
  await padding.fill("0");
  await padding.press("Enter");
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "396");
  // The picture is drawn a moment later, which is not to count for what a test does.
  await page.waitForTimeout(500);
};
