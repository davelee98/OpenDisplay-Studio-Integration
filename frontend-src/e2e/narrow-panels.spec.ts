import { expect, test, type Page } from "@playwright/test";
import {
  libraryItem,
  openDashboard,
  openGallery,
  openKitchen,
  openWithDashboards,
  openWithWidgets,
  storedDashboard,
} from "./helpers";

/** How the panels of a narrow Studio follow the selection, the step of Basic and the focus. */

const PHONE = { width: 360, height: 740 };
const NARROW = { width: 899, height: 740 };
const WIDE = { width: 901, height: 740 };

const tab = (page: Page, name: string) =>
  page.locator("ods-panel-sheet").getByRole("tab", { name, exact: true });

const anySheet = (page: Page) => page.locator("ods-panel-sheet .sheet");

const properties = (page: Page) => page.locator("ods-inspector .properties");

const layers = (page: Page) => page.locator("ods-structure .layer-list");

const scrollTo = (page: Page, panel: "properties" | "layers", top: number) =>
  (panel === "properties" ? properties(page) : layers(page)).evaluate(
    (element, value) => {
      element.scrollTop = value;
      return element.scrollTop;
    },
    top
  );

const addRectangle = async (page: Page) => {
  await tab(page, "Add").click();
  await libraryItem(page, "Rectangle").click();
};

/** What has the focus, and all that it is in, also through web components. */
const focusPath = (page: Page) =>
  page.evaluate(() => {
    let focused = document.activeElement;
    while (focused?.shadowRoot?.activeElement) {
      focused = focused.shadowRoot.activeElement;
    }
    const path: string[] = [];
    let part: Element | null = focused;
    while (part) {
      path.push(part.localName);
      const root: Node = part.getRootNode();
      part =
        part.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
    }
    return path;
  });

test.describe("a selection that was made while its panel was closed", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openKitchen(page);
  });

  test("shows its properties from the top, and later where they were left", async ({
    page,
  }) => {
    await addRectangle(page);
    expect(await scrollTo(page, "properties", 200)).toBeGreaterThan(0);

    await tab(page, "Elements").click();
    await page.getByRole("treeitem", { name: /Kitchen/ }).click();
    await tab(page, "Properties").click();
    await expect(
      page.locator("ods-inspector").getByRole("heading", { name: "Kitchen" })
    ).toBeVisible();
    await expect
      .poll(() => properties(page).evaluate((panel) => panel.scrollTop))
      .toBe(0);

    const left = await scrollTo(page, "properties", 120);
    expect(left).toBeGreaterThan(0);
    await tab(page, "Properties").click();
    await expect(anySheet(page)).toBeHidden();
    await tab(page, "Properties").click();
    await expect(anySheet(page)).toBeVisible();
    await page.waitForTimeout(100);
    expect(await properties(page).evaluate((panel) => panel.scrollTop)).toBe(
      left
    );
  });

  test("shows its row in the tree, which then stays where it is", async ({
    page,
  }) => {
    for (let added = 0; added < 14; added += 1) await addRectangle(page);
    await tab(page, "Elements").click();
    expect(await scrollTo(page, "layers", 5000)).toBeGreaterThan(0);

    await addRectangle(page);
    await tab(page, "Elements").click();
    const row = page.locator(
      'ods-structure [role=treeitem][aria-selected="true"]'
    );
    await expect(row).toBeInViewport({ ratio: 0.9 });

    const left = await scrollTo(page, "layers", 5000);
    await tab(page, "Elements").click();
    await expect(anySheet(page)).toBeHidden();
    await tab(page, "Elements").click();
    await expect(anySheet(page)).toBeVisible();
    await page.waitForTimeout(100);
    expect(await layers(page).evaluate((list) => list.scrollTop)).toBe(left);
  });
});

test.describe("the step of Basic", () => {
  test.beforeEach(async ({ page }) => {
    await openWithWidgets(page, "AB");
    await page.setViewportSize(PHONE);
  });

  test("is Widgets with the properties open, so that two taps join nothing", async ({
    page,
  }) => {
    await tab(page, "Layout").click();
    await expect(page.locator("ods-region-layer .cell").first()).toBeVisible();
    await tab(page, "Properties").click();

    const slots = page.locator("ods-region-layer .slot");
    await expect(slots).toHaveCount(4);
    await slots.nth(0).click();
    await slots.nth(1).click();
    await expect(slots).toHaveCount(4);
    await expect(
      page.locator("ods-inspector").getByRole("heading", { level: 2 }).first()
    ).toHaveText("sensor-card_2");
  });

  test("stays marked in the bar while the sheet is closed", async ({
    page,
  }) => {
    await tab(page, "Layout").click();
    await expect(tab(page, "Layout")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("[aria-current]")).toHaveCount(0);

    await tab(page, "Layout").click();
    await expect(anySheet(page)).toBeHidden();
    await expect(page.locator("ods-region-layer .cell").first()).toBeVisible();
    await expect(tab(page, "Layout")).toHaveAttribute("aria-selected", "false");
    await expect(tab(page, "Layout")).toHaveAttribute("aria-current", "step");
    await expect(page.locator("[aria-current]")).toHaveCount(1);

    await tab(page, "Widgets").click();
    await page.keyboard.press("Escape");
    await expect(tab(page, "Widgets")).toHaveAttribute("aria-current", "step");
  });

  test("is the one of the open tab after the step changed in the wide editor", async ({
    page,
  }) => {
    await tab(page, "Layout").click();
    await page.setViewportSize(WIDE);
    await page
      .locator("ods-basic-steps")
      .getByRole("button", { name: "Widgets", exact: true })
      .click();
    await page.setViewportSize(NARROW);
    await expect(tab(page, "Widgets")).toHaveAttribute("aria-selected", "true");
    await expect(
      page.locator("ods-library .catalog-item").first()
    ).toBeVisible();
  });
});

for (const [width, height, display] of [
  [360, 640, { width: 800, height: 480 }],
  [390, 660, { width: 800, height: 480 }],
  [390, 740, { width: 480, height: 800, rotation: 90 }],
  [412, 780, { width: 480, height: 800, rotation: 90 }],
] as const) {
  test(`all of ${display.width} x ${display.height} shows at ${width} x ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const hall = storedDashboard("hall", "Hall");
    await openWithDashboards(page, [
      { ...hall, display: { ...hall.display, ...display } },
    ]);
    await openDashboard(page, "Hall");
    await tab(page, "Properties").click();
    const isWhole = async () => {
      const shown = await page.locator("ods-canvas .canvas").boundingBox();
      const room = await page.locator(".canvas-stage").boundingBox();
      if (!shown || !room) return false;
      return (
        shown.y >= room.y && shown.y + shown.height <= room.y + room.height
      );
    };
    await expect.poll(isWhole).toBe(true);
  });
}

test("a tile dragged from the library is let go when Studio gets narrow", async ({
  page,
}) => {
  await page.setViewportSize(WIDE);
  await openKitchen(page);
  const elements = page.locator("ods-structure [role=treeitem]");
  const before = await elements.count();
  const tile = await libraryItem(page, "Rectangle").boundingBox();
  if (!tile) throw new Error("The tile is not visible");
  await page.mouse.move(tile.x + 10, tile.y + 10);
  await page.mouse.down();
  await page.mouse.move(400, 400, { steps: 4 });
  await expect(page.locator("ods-library .catalog-drag-ghost")).toBeVisible();

  await page.setViewportSize(NARROW);
  await expect(tab(page, "Add")).toBeVisible();
  await expect(page.locator("ods-library .catalog-drag-ghost")).toHaveCount(0);
  await page.mouse.move(420, 420);
  await page.mouse.up();
  await tab(page, "Elements").click();
  await expect(elements).toHaveCount(before);
});

test.describe("the focus", () => {
  test("goes from a row of the tree to its tab, and back to the tree", async ({
    page,
  }) => {
    await page.setViewportSize(WIDE);
    await openKitchen(page);
    await page.getByRole("treeitem", { name: /Kitchen/ }).focus();

    await page.setViewportSize(NARROW);
    await expect(tab(page, "Elements")).toBeFocused();
    await page.setViewportSize(WIDE);
    await expect.poll(() => focusPath(page)).toContain("ods-structure");
  });

  test("goes from the open sheet to its panel in the wide editor", async ({
    page,
  }) => {
    await page.setViewportSize(NARROW);
    await openKitchen(page);
    await tab(page, "Add").focus();
    await page.keyboard.press("Enter");
    await expect(anySheet(page)).toBeFocused();

    await page.setViewportSize(WIDE);
    await expect.poll(() => focusPath(page)).toContain("ods-library");
  });

  test("goes from a tab of Basic to the properties", async ({ page }) => {
    await openGallery(page);
    await openWithWidgets(page, "A");
    await page.setViewportSize(NARROW);
    await tab(page, "Properties").focus();
    await page.setViewportSize(WIDE);
    await expect.poll(() => focusPath(page)).toContain("ods-inspector");
  });
});
