import { expect, test, type Locator, type Page } from "@playwright/test";
import { openDashboard, openGallery, openWithWidgets } from "./helpers";
import {
  board,
  button,
  container,
  outline as frame,
  placeOf,
  row as layerRow,
} from "./layout-helpers";
import { PHONE, settle } from "./narrow-helpers";
import type { PrimitiveItem, StudioItem } from "../src/types";

/** Selecting everything, and giving a selection the size of the element chosen first. */

const box = (
  id: string,
  [x, y, width, height]: [number, number, number, number],
  state: Partial<PrimitiveItem> = {}
): StudioItem => ({
  id,
  name: id,
  kind: "primitive",
  locked: false,
  hidden: false,
  primitive: {
    type: "rectangle",
    x_start: x,
    y_start: y,
    x_end: x + width - 1,
    y_end: y + height - 1,
    fill: "black",
  },
  ...state,
});

const BOXES = board("Boxes", [
  box("wide", [20, 20, 160, 40]),
  box("tall", [40, 100, 30, 90]),
  box("fixed", [260, 30, 50, 50], { locked: true }),
  box("unseen", [330, 30, 20, 20], { hidden: true }),
  container(
    "pair",
    "pair",
    160,
    undefined,
    [box("left", [0, 0, 30, 60]), box("right", [50, 0, 50, 40])],
    { x: 200, width: 100, height: 60, grouped: true }
  ),
]);

const arrangeButton = (page: Page, name: string): Locator =>
  page
    .getByRole("toolbar", { name: "Arrange the selection" })
    .getByRole("button", { name, exact: true });

const openBoxes = async (page: Page, language = "en", dashboard = BOXES) => {
  await page.addInitScript((stored) => {
    window.__ODS_PROMO__ = { dashboards: [stored] };
  }, dashboard);
  if (language === "en") {
    await openGallery(page);
    await openDashboard(page, dashboard.name);
  } else {
    await page.goto(`/?lang=${language}`);
    await page.locator(".dashboard-card-open").first().click();
  }
  await expect(page.locator("ods-canvas .canvas")).toBeVisible();
  await settle(page);
};

const selectedIds = (page: Page): Promise<string[]> =>
  page
    .locator(".selection.selected")
    .evaluateAll((frames) =>
      frames.map((one) => one.getAttribute("data-item-id") ?? "")
    );

const markedText = (page: Page): Promise<string> =>
  page.evaluate(() => window.getSelection()?.toString() ?? "");

/** How large an element is on the display. */
const sizeOf = async (page: Page, id: string): Promise<number[]> =>
  (await placeOf(frame(page, id))).slice(2);

test.describe("select all", () => {
  test("takes everything that can be seen, and moves nothing", async ({
    page,
  }) => {
    await openBoxes(page);
    const canvas = page.locator("ods-canvas .canvas");
    const before = await canvas.boundingBox();

    await page.keyboard.press("Control+a");

    expect((await selectedIds(page)).sort()).toEqual([
      "fixed",
      "pair",
      "tall",
      "wide",
    ]);
    expect(await canvas.boundingBox()).toEqual(before);
    expect(await markedText(page)).toBe("");
    await expect(button(page, "Undo")).toBeDisabled();
  });

  test("stays in the group that was entered", async ({ page }) => {
    await openBoxes(page);
    await frame(page, "left").dblclick();

    await page.keyboard.press("Control+a");

    expect(await selectedIds(page)).toEqual(["left", "right"]);
    await expect(frame(page, "pair")).toHaveClass(/entered/);
  });

  test("is in the menu of the canvas and of an element", async ({ page }) => {
    await openBoxes(page);
    const entry = page.getByRole("menuitem", { name: /^Select all/ });
    const canvas = page.locator("ods-canvas .canvas");

    await canvas.click({ button: "right", position: { x: 4, y: 4 } });
    await entry.click();
    expect(await selectedIds(page)).toHaveLength(4);

    await page.keyboard.press("Escape");
    expect(await selectedIds(page)).toEqual([]);

    await frame(page, "tall").click({ button: "right" });
    await entry.click();
    expect(await selectedIds(page)).toHaveLength(4);
  });

  test("marks no text of the page on an empty display", async ({ page }) => {
    await openBoxes(page, "en", board("Empty", []));

    await page.keyboard.press("Control+a");

    expect(await markedText(page)).toBe("");
    await page
      .locator("ods-canvas .canvas")
      .click({ button: "right", position: { x: 4, y: 4 } });
    await expect(
      page.getByRole("menuitem", { name: /^Select all/ })
    ).toBeDisabled();
  });

  test("selects the text of a field while typing", async ({ page }) => {
    await openBoxes(page);
    const name = page.getByRole("textbox", { name: "Dashboard name" });
    await name.click();

    await page.keyboard.press("Control+a");

    expect(await selectedIds(page)).toEqual([]);
    const marked = await name.evaluate((field) => {
      const { selectionStart, selectionEnd } = field as HTMLInputElement;
      return [selectionStart, selectionEnd];
    });
    expect(marked).toEqual([0, "Boxes".length]);
  });

  test("does nothing behind a dialog or a menu", async ({ page }) => {
    await openBoxes(page);

    await page.keyboard.press("?");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Control+a");
    expect(await selectedIds(page)).toEqual([]);
    await page.keyboard.press("Escape");

    await frame(page, "tall").click({ button: "right" });
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Control+a");
    expect(await selectedIds(page)).toEqual(["tall"]);
  });

  test("does nothing in the view of the code", async ({ page }) => {
    await openBoxes(page);
    await page.keyboard.press("Control+e");
    await expect(page.locator("ods-canvas")).toHaveCount(0);

    await page.keyboard.press("Control+a");
    await page.keyboard.press("Control+e");

    await expect(frame(page, "tall")).toBeVisible();
    expect(await selectedIds(page)).toEqual([]);
  });

  test("does nothing in Basic", async ({ page }) => {
    await openWithWidgets(page, "A");
    await expect(page.locator("ods-canvas .canvas")).toBeVisible();

    await page.keyboard.press("Control+a");

    expect(await selectedIds(page)).toEqual([]);
    await expect(page.locator(".arrange-bar")).toHaveCount(0);
  });
});

test.describe("the same size", () => {
  test("is that of the element selected first, in one undo step", async ({
    page,
  }) => {
    await openBoxes(page);
    await layerRow(page, "tall").click();
    await layerRow(page, "wide").click({ modifiers: ["Control"] });
    await layerRow(page, "pair").click({ modifiers: ["Control"] });
    await expect(frame(page, "tall")).toHaveClass(/model/);
    await expect(page.locator(".selection.model")).toHaveCount(1);

    const height = arrangeButton(page, "Same height");
    await expect(height).toHaveAttribute("title", "As tall as tall");
    const before = await frame(page, "wide").boundingBox();
    await height.click();

    expect(await sizeOf(page, "wide")).toEqual([160, 90]);
    expect(await sizeOf(page, "pair")).toEqual([100, 90]);
    const after = await frame(page, "wide").boundingBox();
    expect([after?.x, after?.y]).toEqual([before?.x, before?.y]);
    await expect(height).toBeDisabled();
    expect((await selectedIds(page)).sort()).toEqual(["pair", "tall", "wide"]);

    await page.keyboard.press("Control+z");
    expect(await sizeOf(page, "wide")).toEqual([160, 40]);
    expect(await sizeOf(page, "pair")).toEqual([100, 60]);
    await expect(button(page, "Undo")).toBeDisabled();
  });

  test("marks the first one also when a layout left it no room", async ({
    page,
  }) => {
    const row = container("row", "row", 20, { display: "flex" }, [
      { ...box("squeezed", [0, 0, 40, 40]), layoutRules: { w: 0, h: 40 } },
    ]);
    const dashboard = board("Squeezed", [row, box("other", [40, 120, 60, 40])]);
    await openBoxes(page, "en", dashboard);

    await layerRow(page, "squeezed").click();
    await layerRow(page, "other").click({ modifiers: ["Control"] });

    await expect(frame(page, "squeezed")).toHaveClass(/zero-sized/);
    await expect(frame(page, "squeezed")).toHaveClass(/model/);
  });

  test("names the lowest layer after Select all and keeps a locked one", async ({
    page,
  }) => {
    await openBoxes(page);
    await page.keyboard.press("Control+a");

    const width = arrangeButton(page, "Same width");
    await expect(width).toHaveAttribute("title", "As wide as wide");
    await width.click();

    expect(await sizeOf(page, "tall")).toEqual([160, 90]);
    expect(await sizeOf(page, "fixed")).toEqual([50, 50]);
  });

  test("needs two elements", async ({ page }) => {
    await openBoxes(page);
    const width = arrangeButton(page, "Same width");
    await expect(width).toBeDisabled();

    await layerRow(page, "tall").click();

    await expect(width).toBeDisabled();
    await expect(width).toHaveAttribute("title", "Same width");
    await expect(page.locator(".selection.model")).toHaveCount(0);
  });

  test("can be reached with Tab on a phone, where nothing cuts it off", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await openBoxes(page);
    await page.keyboard.press("Control+a");
    await arrangeButton(page, "Same width").focus();

    await page.keyboard.press("Tab");

    const height = arrangeButton(page, "Same height");
    await expect(height).toBeFocused();
    const { x = 0, width = 0 } = (await height.boundingBox()) ?? {};
    expect(x + width).toBeLessThanOrEqual(PHONE.width - 8);
  });

  test("is named in German, also in a narrow Studio", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openBoxes(page, "de");
    await page.keyboard.press("Control+a");

    const width = page.getByRole("button", { name: "Gleiche Breite" });
    await expect(width).toHaveAttribute("title", "So breit wie wide");
    await width.click();

    expect(await sizeOf(page, "tall")).toEqual([160, 90]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    ).toBe(true);
  });
});
