import { expect, test, type Page } from "@playwright/test";
import {
  libraryItem,
  openDashboard,
  openKitchen,
  openWithDashboards,
  openWithWidgets,
  storedDashboard,
} from "./helpers";
import {
  anySheet,
  boxOf,
  freeStage,
  middleOf,
  PHONE,
  PHONE_HELD_SIDEWAYS,
  selectionBar,
  settle,
  tab,
} from "./narrow-helpers";
import {
  dragWithFinger,
  fingersOn,
  moveFingers,
  tap,
  type Point,
} from "./touch-helpers";

/** Fingers on a phone, where the panels are in a sheet that takes its room from the canvas. */

test.use({ hasTouch: true });

const TURNED = { width: 740, height: 460 };

const undo = (page: Page) =>
  page.getByRole("button", { name: "Undo", exact: true });
const rows = (page: Page) => page.locator("ods-structure [role=treeitem]");
const element = (page: Page, id: string) =>
  page.locator(`ods-canvas [data-item-id="${id}"]`).first();

const canvasBox = (page: Page) => boxOf(page.locator("ods-canvas .canvas"));
/** Whether the display is whole in the middle of what the bars leave, and fills it one way. */
const expectFitted = async (page: Page) => {
  await settle(page);
  const shown = await canvasBox(page);
  const room = await freeStage(page);
  const share = Math.max(shown.width / room.width, shown.height / room.height);
  expect(share).toBeGreaterThan(0.8);
  expect(share).toBeLessThan(0.96);
  expect(middleOf(shown).x).toBeCloseTo(middleOf(room).x, -0.5);
  expect(middleOf(shown).y).toBeCloseTo(middleOf(room).y, -0.5);
};

/** A place on the stage beside the display. */
const besideDisplay = async (page: Page): Promise<Point> => {
  const { x, y, width } = await freeStage(page);
  return { x: x + width / 2, y: y + 12 };
};

test.describe("the stage changes while a finger is down", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openKitchen(page);
    await expectFitted(page);
  });

  test("turning the phone fits the view again once the finger is lifted", async ({
    page,
  }) => {
    const before = await canvasBox(page);
    const touch = await fingersOn(page);
    await touch("touchStart", await besideDisplay(page));
    await page.setViewportSize(TURNED);
    await settle(page);
    // Not under the finger.
    expect((await canvasBox(page)).width).toBeCloseTo(before.width, 0);

    await touch("touchEnd");
    await expectFitted(page);
    expect((await canvasBox(page)).width).not.toBeCloseTo(before.width, 0);
  });

  test("so does the sheet, and closing it", async ({ page }) => {
    const large = await canvasBox(page);
    const touch = await fingersOn(page);
    for (const isOpen of [true, false]) {
      const before = await canvasBox(page);
      await touch("touchStart", await besideDisplay(page));
      await tab(page, "Elements").click();
      await expect(anySheet(page)).toBeVisible({ visible: isOpen });
      await settle(page);
      expect((await canvasBox(page)).width).toBeCloseTo(before.width, 0);
      await touch("touchEnd");
      await expectFitted(page);
    }
    expect((await canvasBox(page)).width).toBeCloseTo(large.width, 0);
  });

  test("a view that the finger has moved stays as it is", async ({ page }) => {
    const before = await canvasBox(page);
    const from = await besideDisplay(page);
    const touch = await fingersOn(page);
    await touch("touchStart", from);
    await moveFingers(touch, [from], [{ x: from.x + 60, y: from.y + 10 }]);
    await page.setViewportSize(TURNED);
    await settle(page);
    await touch("touchEnd");
    await settle(page);
    const after = await canvasBox(page);
    expect(after.width).toBeCloseTo(before.width, 0);
    expect(middleOf(after).x).toBeCloseTo(
      middleOf(await freeStage(page)).x + 60,
      -0.5
    );
  });

  test("a press on a tab takes the drag back and opens the sheet", async ({
    page,
  }) => {
    await tap(page, middleOf(await boxOf(element(page, "temperature"))));
    await expect(page.locator("ods-canvas .selection.selected")).toHaveCount(1);
    const shown = await canvasBox(page);
    const before = await boxOf(element(page, "temperature"));
    const from = middleOf(before);
    const touch = await fingersOn(page);
    await touch("touchStart", from);
    await moveFingers(touch, [from], [{ x: from.x + 40, y: from.y + 40 }]);
    await expect
      .poll(async () => (await boxOf(element(page, "temperature"))).x)
      .toBeGreaterThan(before.x + 10);

    await tab(page, "Elements").click();
    await expect(anySheet(page)).toBeVisible();
    await touch("touchEnd");
    await expect(undo(page)).toBeDisabled();
    await expectFitted(page);

    await tab(page, "Elements").click();
    await expectFitted(page);
    expect((await canvasBox(page)).width).toBeCloseTo(shown.width, 0);
    expect((await boxOf(element(page, "temperature"))).x).toBeCloseTo(
      before.x,
      0
    );
  });

  test("a second finger on a tab takes the drag back too", async ({ page }) => {
    await tap(page, middleOf(await boxOf(element(page, "temperature"))));
    const before = await boxOf(element(page, "temperature"));
    const from = middleOf(before);
    const to = { x: from.x + 40, y: from.y + 40 };
    const touch = await fingersOn(page);
    await touch("touchStart", from);
    await moveFingers(touch, [from], [to]);
    await touch("touchStart", to, middleOf(await boxOf(tab(page, "Add"))));
    await touch("touchEnd");
    await expect(undo(page)).toBeDisabled();
  });
});

test.describe("a finger on the sheet", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openKitchen(page);
    await tap(page, middleOf(await boxOf(element(page, "temperature"))));
  });

  test("scrolls it and leaves the canvas where it is", async ({ page }) => {
    await tap(page, middleOf(await boxOf(tab(page, "Properties"))));
    await expect(anySheet(page)).toBeVisible();
    await settle(page);
    const before = await canvasBox(page);
    const panel = page.locator("ods-inspector .properties");
    const { x, y, height } = await boxOf(panel);
    await dragWithFinger(page, { x: x + 6, y: y + height - 20 }, 0, -120);
    await expect
      .poll(() => panel.evaluate((list) => list.scrollTop))
      .toBeGreaterThan(40);
    expect(await canvasBox(page)).toEqual(before);
    await expect(undo(page)).toBeDisabled();
  });

  test("scrolls the library over its tiles and adds nothing, and a tap adds", async ({
    page,
  }) => {
    await tap(page, middleOf(await boxOf(tab(page, "Add"))));
    await settle(page);
    const count = await rows(page).count();
    const list = page.locator("ods-library .catalog-scroll");
    const tile = middleOf(await boxOf(libraryItem(page, "Container")));
    await dragWithFinger(page, tile, 0, -120);
    await expect
      .poll(() => list.evaluate((part) => part.scrollTop))
      .toBeGreaterThan(40);
    await expect(page.locator("ods-library .catalog-drag-ghost")).toHaveCount(
      0
    );
    // Sideways, and onto the canvas, it adds nothing either.
    await dragWithFinger(page, tile, 60, -300);
    await settle(page);
    await expect(rows(page)).toHaveCount(count);
    await expect(undo(page)).toBeDisabled();

    // The first tap after scrolling can stop it, so it waits.
    await page.waitForTimeout(500);
    await list.evaluate((part) => part.scrollTo(0, 0));
    await tap(page, middleOf(await boxOf(libraryItem(page, "Container"))));
    await expect(rows(page)).toHaveCount(count + 1);
  });

  test("scrolls the tree over its rows, selects with a tap and moves no row", async ({
    page,
  }) => {
    for (let added = 0; added < 12; added += 1) {
      await tab(page, "Add").click();
      await libraryItem(page, "Rectangle").click();
    }
    await tab(page, "Elements").click();
    await settle(page);
    const order = () =>
      rows(page).evaluateAll((all) =>
        all.map((row) => (row as HTMLElement).dataset.itemId)
      );
    const before = await order();
    const list = page.locator("ods-structure .layer-list");
    await list.evaluate((part) => part.scrollTo(0, 0));
    const at = middleOf(await boxOf(rows(page).nth(4)));
    await dragWithFinger(page, at, 0, -90);
    await expect
      .poll(() => list.evaluate((part) => part.scrollTop))
      .toBeGreaterThan(40);
    // The list ends here, and a finger that goes on still moves no row.
    await list.evaluate((part) => part.scrollTo(0, 5000));
    await dragWithFinger(page, at, 0, -60);
    expect(await order()).toEqual(before);
    await expect(page.locator(".drop-before, .drop-after")).toHaveCount(0);

    await page.waitForTimeout(500);
    const row = rows(page).last();
    await tap(page, middleOf(await boxOf(row)));
    await expect(row).toHaveAttribute("aria-selected", "true");
  });
});

test("tapping Properties leaves the Layout step, so two taps join nothing", async ({
  page,
}) => {
  await openWithWidgets(page, "AB");
  await page.setViewportSize(PHONE);
  await tap(page, middleOf(await boxOf(tab(page, "Layout"))));
  await expect(page.locator("ods-region-layer .cell").first()).toBeVisible();
  await tap(page, middleOf(await boxOf(tab(page, "Properties"))));
  const slots = page.locator("ods-region-layer .slot");
  await expect(slots).toHaveCount(4);
  await settle(page);

  await tap(page, middleOf(await boxOf(slots.nth(0))));
  await tap(page, middleOf(await boxOf(slots.nth(1))));
  await expect(
    page.locator("ods-inspector").getByRole("heading", { level: 2 }).first()
  ).toHaveText("sensor-card_2");
  await expect(slots).toHaveCount(4);
});

test.describe("a view that was lost over a low canvas", () => {
  const fit = (page: Page) =>
    page
      .locator("ods-zoom-bar")
      .getByRole("button", { name: "Fit", exact: true });
  const pinch = async (page: Page) => {
    const { x, y } = middleOf(await canvasBox(page));
    const pair = (half: number): Point[] => [
      { x: x - half, y },
      { x: x + half, y },
    ];
    const touch = await fingersOn(page);
    await touch("touchStart", ...pair(20));
    await moveFingers(touch, pair(20), pair(70));
    await touch("touchEnd");
  };

  test("comes back with Fit over an open panel", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openKitchen(page);
    await tab(page, "Elements").click();
    await expectFitted(page);
    const before = await canvasBox(page);
    await expect(page.locator("ods-zoom-bar")).toHaveCount(0);

    await pinch(page);
    await expect(page.locator("ods-zoom-bar").getByRole("button")).toHaveCount(
      1
    );
    expect((await canvasBox(page)).width).toBeGreaterThan(before.width * 2);
    await fit(page).focus();
    await page.keyboard.press("Enter");
    await expect(fit(page)).toHaveCount(0);
    expect(await canvasBox(page)).toEqual(before);
    await expect(page.locator(".canvas-stage")).toBeFocused();
  });

  test("Fit makes room for the bar of the selection and for hints", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE_HELD_SIDEWAYS);
    await page.goto("/?asleep");
    await page.locator(".dashboard-card-open").first().click();
    await expectFitted(page);
    const before = await canvasBox(page);
    await element(page, "temperature").click();
    await expect(selectionBar(page)).toBeVisible();
    await pinch(page);
    expect((await canvasBox(page)).width).toBeGreaterThan(before.width * 2);
    await expect(fit(page)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(fit(page)).toBeVisible();

    await page.getByRole("button", { name: "Send to device" }).click();
    const hint = page.locator("ods-delivery-status ha-alert");
    // Nothing of the button is over the hint, so its own button can be pressed.
    await hint.getByRole("button", { name: "Dismiss alert" }).click();
    await expect(hint).toHaveCount(0);
    await fit(page).click();
    await expect.poll(() => canvasBox(page)).toEqual(before);
  });
});

test("two fingers zoom from a fit below 25 % without a jump", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const hall = storedDashboard("hall", "Hall");
  await openWithDashboards(page, [
    { ...hall, display: { ...hall.display, width: 800, height: 480 } },
  ]);
  await openDashboard(page, "Hall");
  await tab(page, "Add").click();
  await expectFitted(page);
  const fitted = await canvasBox(page);
  expect(fitted.width).toBeLessThan(800 * 0.25);

  const { x, y } = middleOf(fitted);
  const pair = (half: number): Point[] => [
    { x: x - half, y },
    { x: x + half, y },
  ];
  const touch = await fingersOn(page);
  await touch("touchStart", ...pair(50));
  await moveFingers(touch, pair(50), pair(55));
  await expect
    .poll(async () => (await canvasBox(page)).width / fitted.width)
    .toBeCloseTo(1.1, 1);
  // Not further out than the fit.
  await moveFingers(touch, pair(55), pair(30));
  await expect
    .poll(async () => (await canvasBox(page)).width)
    .toBeCloseTo(fitted.width, 0);
  await touch("touchEnd");
});
