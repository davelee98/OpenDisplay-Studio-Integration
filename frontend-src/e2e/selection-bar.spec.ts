import { expect, test, type Page } from "@playwright/test";
import { slots } from "./basic-helpers";
import { openDashboard, openGallery, openWithWidgets } from "./helpers";
import { board, container, outline } from "./layout-helpers";
import {
  anySheet,
  boxOf,
  expectApart,
  PHONE,
  PHONE_HELD_SIDEWAYS,
  selectionBar,
  settle,
  tab,
} from "./narrow-helpers";
import type { StudioItem } from "../src/types";

/** The bar over the canvas of a narrow Studio, for what is selected. */

const box = (id: string, x: number, locked = false): StudioItem => ({
  id,
  name: id,
  kind: "primitive",
  locked,
  hidden: false,
  primitive: {
    type: "rectangle",
    x_start: x,
    y_start: 40,
    x_end: x + 60,
    y_end: 100,
    fill: "black",
  },
});

const LONG_NAME = "The temperature in the kitchen beside the window";
const BOXES = board("Boxes", [
  box("one", 40),
  box("two", 140),
  box("fixed", 240, true),
  { ...box("long", 340), name: LONG_NAME },
  container("pair", "pair", 160, undefined, [box("inside", 0)], {
    x: 40,
    width: 100,
    height: 100,
    grouped: true,
  }),
]);

const inBar = (page: Page, name: string) =>
  selectionBar(page).getByRole("button", { name, exact: true });
const zoomBar = (page: Page) => page.locator("ods-zoom-bar .zoom-controls");
const openBoxes = async (page: Page, language = "en") => {
  await page.addInitScript((dashboard) => {
    window.__ODS_PROMO__ = { dashboards: [dashboard] };
  }, BOXES);
  if (language === "en") {
    await openGallery(page);
    await openDashboard(page, "Boxes");
  } else {
    await page.goto(`/?lang=${language}`);
    await page.locator(".dashboard-card-open").first().click();
  }
  await expect(outline(page, "one")).toBeVisible();
  await settle(page);
};

test.describe("in Advanced", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openBoxes(page);
  });

  test("names what is selected, without moving the canvas or taking the focus", async ({
    page,
  }) => {
    await expect(page.locator("ods-selection-bar")).toHaveCount(0);
    const view = await boxOf(page.locator(".canvas"));
    await outline(page, "one").click();
    await expect(selectionBar(page)).toHaveAccessibleName("one");
    await expect(selectionBar(page)).toContainText("one");
    expect(await boxOf(page.locator(".canvas"))).toEqual(view);
    await expect(selectionBar(page).locator(":focus")).toHaveCount(0);

    await outline(page, "two").click({ modifiers: ["Shift"] });
    await expect(selectionBar(page)).toContainText("2 elements");
    await outline(page, "inside").click();
    await expect(selectionBar(page)).toContainText("pair");
  });

  test("Deselect takes the selection back, and the focus is not lost", async ({
    page,
  }) => {
    await outline(page, "one").click();
    await inBar(page, "Deselect").focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".selected")).toHaveCount(0);
    await expect(selectionBar(page)).toHaveCount(0);
    await expect(page.locator(".shell")).toBeFocused();
  });

  test("Edit opens the properties, which have the bar's place", async ({
    page,
  }) => {
    await outline(page, "one").click();
    await inBar(page, "Edit").focus();
    await page.keyboard.press("Enter");
    await expect(tab(page, "Properties")).toHaveAttribute(
      "aria-selected",
      "true"
    );
    await expect(anySheet(page)).toBeFocused();
    await expect(selectionBar(page)).toHaveCount(0);
    await tab(page, "Properties").click();
    await expect(selectionBar(page)).toContainText("one");
  });

  test("Delete asks first, and undo brings it back", async ({ page }) => {
    await outline(page, "one").click();
    await inBar(page, "Delete").click();
    const question = page.getByRole("dialog", { name: "Delete one?" });
    await question.getByRole("button", { name: "Cancel" }).click();
    await expect(outline(page, "one")).toBeVisible();

    await inBar(page, "Delete").click();
    await question.getByRole("button", { name: "Delete element" }).click();
    await expect(outline(page, "one")).toHaveCount(0);
    await expect(selectionBar(page)).toHaveCount(0);
    await expect(page.locator(".shell")).toBeFocused();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(outline(page, "one")).toBeVisible();
  });

  test("a locked element can be deleted, as everywhere", async ({ page }) => {
    await outline(page, "fixed").click();
    await expect(inBar(page, "Delete")).toBeEnabled();
  });

  test("is not there from 900 px up", async ({ page }) => {
    await outline(page, "one").click();
    await page.setViewportSize({ width: 901, height: 740 });
    await expect(page.locator("ods-selection-bar")).toHaveCount(0);
    await page.setViewportSize({ width: 899, height: 740 });
    await expect(selectionBar(page)).toBeVisible();
  });
});

test.describe("in Basic", () => {
  test.beforeEach(async ({ page }) => {
    await openWithWidgets(page, "A");
    await page.setViewportSize(PHONE);
    await tab(page, "Widgets").click();
    await tab(page, "Widgets").click();
    await expect(anySheet(page)).toBeHidden();
    await settle(page);
  });

  test("Delete removes the Inklet and keeps the region", async ({ page }) => {
    await slots(page).first().click();
    await expect(selectionBar(page)).toContainText("sensor-card_1");
    await inBar(page, "Delete").click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Delete element" })
      .click();
    await expect(slots(page)).toHaveCount(4);
    await expect(page.locator("ods-region-layer .slot.empty")).toHaveCount(4);
  });

  test("an empty region is filled with Edit, and let go of", async ({
    page,
  }) => {
    await slots(page).nth(1).click();
    await expect(selectionBar(page)).toContainText("Region B");
    await expect(inBar(page, "Delete")).toHaveCount(0);
    await inBar(page, "Deselect").click();
    await expect(selectionBar(page)).toHaveCount(0);

    await slots(page).nth(1).click();
    await inBar(page, "Edit").click();
    await expect(tab(page, "Widgets")).toHaveAttribute("aria-selected", "true");
    await page
      .locator("ods-library .catalog-item")
      .filter({ hasText: "Sensor card" })
      .click();
    await expect(slots(page).nth(1)).not.toHaveClass(/empty/);
    await expect(slots(page).nth(2)).toHaveClass(/empty/);
  });
});

for (const [language, names] of [
  ["en", ["Deselect", "Edit", "Delete"]],
  ["de", ["Auswahl aufheben", "Bearbeiten", "Löschen"]],
  ["pl", ["Odznacz", "Edytuj", "Usuń"]],
] as const) {
  for (const size of [PHONE, PHONE_HELD_SIDEWAYS]) {
    test(`stands clear of the zoom bar and the hints: ${language}, ${size.width}`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await openBoxes(page, language);
      await outline(page, "long").click({ force: true });
      const bar = await boxOf(selectionBar(page));
      expect(bar.x).toBeGreaterThanOrEqual(0);
      expect(bar.x + bar.width).toBeLessThanOrEqual(size.width);
      for (const name of names) {
        const button = await boxOf(inBar(page, name));
        expect(button.height).toBeGreaterThanOrEqual(36);
        expect(button.x + button.width).toBeLessThanOrEqual(bar.x + bar.width);
      }
      if (await zoomBar(page).isVisible()) {
        expectApart(bar, await boxOf(zoomBar(page)));
      }

      await page.evaluate(() =>
        window.__ODS_E2E__.setWarnings([
          { code: "elements_dropped", itemId: "one", itemName: "one" },
        ])
      );
      await page.keyboard.press("ArrowRight");
      await expect(page.locator(".narrow-warning")).toBeVisible();
      // What is longer than its place scrolls in it.
      const hint = page.locator(".hints");
      expectApart(bar, await boxOf(hint));
      if (await zoomBar(page).isVisible()) {
        expectApart(await boxOf(hint), await boxOf(zoomBar(page)));
      }
    });
  }
}
