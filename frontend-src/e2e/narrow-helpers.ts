import { expect, type Locator, type Page } from "@playwright/test";
import type { ItemBounds } from "../src/types";

/** The parts of a Studio that is narrower than 900 px. */

export const PHONE = { width: 360, height: 740 };
export const LOW_PHONE = { width: 360, height: 640 };
export const PHONE_HELD_SIDEWAYS = { width: 740, height: 360 };

export const tab = (page: Page, name: string) =>
  page.locator("ods-panel-sheet").getByRole("tab", { name, exact: true });

export const anySheet = (page: Page) => page.locator("ods-panel-sheet .sheet");

export const selectionBar = (page: Page) =>
  page.locator("ods-selection-bar").getByRole("toolbar");

export const boxOf = async (part: Locator): Promise<ItemBounds> => {
  const box = await part.boundingBox();
  if (!box) throw new Error("It is not visible");
  return box;
};

export const middleOf = ({ x, y, width, height }: ItemBounds) => ({
  x: x + width / 2,
  y: y + height / 2,
});

export const zoomBar = (page: Page) =>
  page.locator("ods-zoom-bar .zoom-controls");

/** What the bars leave of the canvas for the display. Both keep their room at all times. */
export const freeStage = async (page: Page): Promise<ItemBounds> => {
  const stage = await boxOf(page.locator("ods-canvas .canvas-stage"));
  if (!(await zoomBar(page).isVisible())) return stage;
  const isOneRow = stage.width > 560;
  const rows = isOneRow || (await anySheet(page).isVisible()) ? 1 : 2;
  return { ...stage, height: stage.height - 48 * rows };
};

/** The view follows a new size of the stage a moment later. */
export const settle = (page: Page) => page.waitForTimeout(200);

export const expectApart = (first: ItemBounds, second: ItemBounds) => {
  const isApart =
    first.x + first.width <= second.x + 0.5 ||
    second.x + second.width <= first.x + 0.5 ||
    first.y + first.height <= second.y + 0.5 ||
    second.y + second.height <= first.y + 0.5;
  expect(isApart, JSON.stringify({ first, second })).toBe(true);
};
