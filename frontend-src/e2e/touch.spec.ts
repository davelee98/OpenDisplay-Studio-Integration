import { expect, test, type Locator, type Page } from "@playwright/test";
import { divider, slots, widgetsInRegions } from "./basic-helpers";
import {
  libraryItem,
  openDashboard,
  openGallery,
  openWithWidgets,
  showStep,
  withoutRandomUuid,
} from "./helpers";
import {
  board,
  button,
  childrenOf,
  container,
  expectNothingChanged,
  outline,
  row,
} from "./layout-helpers";
import {
  dragWithFinger,
  fingersOn,
  moveFingers,
  tap,
  type Point,
} from "./touch-helpers";
import type { ItemBounds, StudioItem } from "../src/types";

/** The canvas on a touch screen: moving the view, zooming it, selecting and moving elements. */

test.use({ hasTouch: true });

const rectangle = (
  id: string,
  box: ItemBounds,
  locked = false
): StudioItem => ({
  id,
  name: id,
  kind: "primitive",
  locked,
  hidden: false,
  primitive: {
    type: "rectangle",
    x_start: box.x,
    y_start: box.y,
    x_end: box.x + box.width - 1,
    y_end: box.y + box.height - 1,
    fill: "black",
  },
});

const DASHBOARDS = [
  board(
    "Boxes",
    [
      rectangle("one", { x: 40, y: 40, width: 100, height: 80 }),
      rectangle("two", { x: 240, y: 40, width: 100, height: 80 }),
      rectangle("fixed", { x: 240, y: 200, width: 100, height: 80 }, true),
      container(
        "group",
        "group",
        200,
        undefined,
        [rectangle("inside", { x: 0, y: 0, width: 100, height: 60 })],
        { x: 40, width: 100, height: 60, grouped: true }
      ),
    ],
    { snapSize: 1 }
  ),
  board("Row", [
    container("row", "row", 40, { display: "flex", gap: 10 }, [
      rectangle("first", { x: 0, y: 0, width: 60, height: 40 }),
      rectangle("second", { x: 0, y: 0, width: 60, height: 40 }),
    ]),
  ]),
];

const middleOf = async (element: Locator): Promise<Point> => {
  const box = await element.boundingBox();
  if (!box) throw new Error("It is not visible");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const canvasOf = (page: Page) => page.locator(".canvas");
const cornerOf = async (element: Locator): Promise<Point> => {
  const box = await element.boundingBox();
  if (!box) throw new Error("It is not visible");
  return { x: box.x, y: box.y };
};
/** The view at rest, as zoom and the place of the display. */
const viewOf = async (page: Page) => {
  const box = await canvasOf(page).boundingBox();
  if (!box) throw new Error("The canvas is not visible");
  return box;
};
/** Where the display went after something moved the view, compared with before. */
const expectViewMoved = async (
  page: Page,
  before: ItemBounds,
  dx: number,
  dy: number
) => {
  await expect
    .poll(async () => (await viewOf(page)).x - before.x)
    .toBeCloseTo(dx, 0);
  const after = await viewOf(page);
  expect(after.y - before.y).toBeCloseTo(dy, 0);
  expect(after.width).toBeCloseTo(before.width, 0);
};
const placeOnDisplay = async (page: Page, id: string): Promise<Point> => {
  const canvas = await cornerOf(canvasOf(page));
  const element = await cornerOf(outline(page, id));
  return { x: element.x - canvas.x, y: element.y - canvas.y };
};
const select = async (page: Page, id: string) => {
  await row(page, id).click();
  await expect(outline(page, id)).toHaveClass(/selected/);
};
const openBoxes = async (page: Page, name = "Boxes") => {
  await withoutRandomUuid(page);
  await page.addInitScript((dashboards) => {
    window.__ODS_PROMO__ = { dashboards };
  }, DASHBOARDS);
  await openGallery(page);
  await openDashboard(page, name);
  await button(page, "1×").click();
};
const noSelection = (page: Page) =>
  expect(page.locator(".selected")).toHaveCount(0);

test.describe("one finger in Advanced", () => {
  test.beforeEach(async ({ page }) => openBoxes(page));

  test("moves the view beside the display", async ({ page }) => {
    const before = await viewOf(page);
    await dragWithFinger(page, { x: before.x - 40, y: before.y + 50 }, 60, -30);
    await expectViewMoved(page, before, 60, -30);
    await expectNothingChanged(page);
  });

  test("moves the view on the empty display and draws no box", async ({
    page,
  }) => {
    await select(page, "one");
    const before = await viewOf(page);
    const from = { x: before.x + 190, y: before.y + 20 };
    const touch = await fingersOn(page);
    await touch("touchStart", from);
    await moveFingers(touch, [from], [{ x: from.x - 50, y: from.y + 40 }]);
    await expect(page.locator(".marquee")).toHaveCount(0);
    await touch("touchEnd");
    await expectViewMoved(page, before, -50, 40);
    // Only a tap lets go of the selection.
    await expect(outline(page, "one")).toHaveClass(/selected/);
  });

  test("moves the view on an element that is not selected", async ({
    page,
  }) => {
    const before = await viewOf(page);
    await dragWithFinger(page, await middleOf(outline(page, "one")), 40, 30);
    await expectViewMoved(page, before, 40, 30);
    await noSelection(page);
    await expectNothingChanged(page);
  });

  test("moves the selected element, as one step", async ({ page }) => {
    const view = await viewOf(page);
    await tap(page, await middleOf(outline(page, "one")));
    await expect(outline(page, "one")).toHaveClass(/selected/);
    const before = await placeOnDisplay(page, "one");

    await dragWithFinger(page, await middleOf(outline(page, "one")), 40, 30);

    await expect
      .poll(async () => (await placeOnDisplay(page, "one")).x - before.x)
      .toBeGreaterThan(30);
    await expectViewMoved(page, view, 0, 0);
    await button(page, "Undo").click();
    await expect(button(page, "Undo")).toBeDisabled();
    expect((await placeOnDisplay(page, "one")).x).toBeCloseTo(before.x, 0);
  });

  test("moves the view on a selected element that cannot be moved", async ({
    page,
  }) => {
    await select(page, "fixed");
    const before = await viewOf(page);
    await dragWithFinger(page, await middleOf(outline(page, "fixed")), -40, 30);
    await expectViewMoved(page, before, -40, 30);
    await expectNothingChanged(page);
  });

  test("selects with a tap that trembles, and lets go beside", async ({
    page,
  }) => {
    const before = await viewOf(page);
    await dragWithFinger(page, await middleOf(outline(page, "two")), 4, 3);
    await expect(outline(page, "two")).toHaveClass(/selected/);
    // The same on the selected element: it stays where it is.
    await dragWithFinger(page, await middleOf(outline(page, "two")), 4, 3);
    await expectNothingChanged(page);
    await expectViewMoved(page, before, 0, 0);

    await tap(page, { x: before.x + 190, y: before.y + 20 });
    await noSelection(page);
  });

  test("opens a group with a double tap", async ({ page }) => {
    await tap(page, await middleOf(outline(page, "group")), 2);
    await expect(outline(page, "group")).toHaveClass(/entered/);
    await tap(page, await middleOf(outline(page, "inside")));
    await expect(outline(page, "inside")).toHaveClass(/selected/);
  });

  test("takes hold of a handle from further outside", async ({ page }) => {
    await select(page, "one");
    const box = await outline(page, "one").boundingBox();
    if (!box) throw new Error("It is not visible");
    const beside = { x: box.x - 12, y: box.y + box.height / 2 };
    const front = await page
      .locator("ods-canvas")
      .evaluate(
        (canvas, { x, y }) =>
          canvas.shadowRoot
            ?.elementFromPoint(x, y)
            ?.getAttribute("data-resize-handle"),
        beside
      );
    expect(front).toBe("w");
  });

  test("ends like Escape when the system takes over", async ({ page }) => {
    await select(page, "one");
    const before = await placeOnDisplay(page, "one");
    const from = await middleOf(outline(page, "one"));
    const touch = await fingersOn(page);
    await touch("touchStart", from);
    await moveFingers(touch, [from], [{ x: from.x + 40, y: from.y + 30 }]);
    await expect
      .poll(async () => (await placeOnDisplay(page, "one")).x - before.x)
      .toBeGreaterThan(30);
    await touch("touchCancel");
    await expect
      .poll(async () => (await placeOnDisplay(page, "one")).x)
      .toBeCloseTo(before.x, 0);
    await expectNothingChanged(page);
    // The next finger is the first one again.
    const view = await viewOf(page);
    await dragWithFinger(page, { x: view.x - 40, y: view.y + 50 }, 30, 0);
    await expectViewMoved(page, view, 30, 0);
  });

  test("opens the menu when it stays, and drags no more", async ({ page }) => {
    await select(page, "one");
    const before = await placeOnDisplay(page, "one");
    const from = await middleOf(outline(page, "one"));
    const touch = await fingersOn(page);
    await touch("touchStart", from);
    // The browser of the tests does not notice a long press by itself.
    await outline(page, "one").dispatchEvent("contextmenu", {
      clientX: from.x,
      clientY: from.y,
    });
    await expect(page.getByRole("menu")).toBeVisible();
    await moveFingers(touch, [from], [{ x: from.x + 40, y: from.y + 30 }]);
    await touch("touchEnd");
    expect((await placeOnDisplay(page, "one")).x).toBeCloseTo(before.x, 0);
    await expectNothingChanged(page);
  });

  test("on the zoom bar presses its buttons and moves nothing", async ({
    page,
  }) => {
    const before = await viewOf(page);
    await tap(page, await middleOf(button(page, "2×")));
    await expect
      .poll(async () => (await viewOf(page)).width)
      .toBeCloseTo(before.width * 2, 0);
    const zoomed = await viewOf(page);
    await dragWithFinger(page, await middleOf(button(page, "Reset")), -60, 0);
    await expectViewMoved(page, zoomed, 0, 0);
  });
});

test("a finger moves all selected elements together", async ({ page }) => {
  await openBoxes(page);
  await select(page, "one");
  await row(page, "two").click({ modifiers: ["Shift"] });
  const before = await placeOnDisplay(page, "one");
  await tap(page, await middleOf(outline(page, "two")));
  await expect(page.locator(".multi-selection")).toBeVisible();

  await dragWithFinger(page, await middleOf(outline(page, "two")), 0, 30);

  await expect
    .poll(async () => (await placeOnDisplay(page, "one")).y - before.y)
    .toBeGreaterThan(20);
});

test("a finger changes the order in a row, but only of the selected element", async ({
  page,
}) => {
  await openBoxes(page, "Row");
  const order = async () => (await childrenOf(page, "row")).map(({ id }) => id);
  const view = await viewOf(page);
  await dragWithFinger(page, await middleOf(outline(page, "first")), 90, 0);
  await expectViewMoved(page, view, 90, 0);
  expect(await order()).toEqual(["first", "second"]);

  await tap(page, await middleOf(outline(page, "first")));
  await expect(outline(page, "first")).toHaveClass(/selected/);
  await dragWithFinger(page, await middleOf(outline(page, "first")), 90, 0);
  await expect.poll(order).toEqual(["second", "first"]);
});

test.describe("two fingers in Advanced", () => {
  test.beforeEach(async ({ page }) => openBoxes(page));

  test("zoom around the point between them and move the view", async ({
    page,
  }) => {
    const before = await viewOf(page);
    const from = [
      { x: before.x + 100, y: before.y + 100 },
      { x: before.x + 200, y: before.y + 100 },
    ];
    const to = [
      { x: before.x + 80, y: before.y + 130 },
      { x: before.x + 280, y: before.y + 130 },
    ];
    const touch = await fingersOn(page);
    await touch("touchStart", from[0]);
    await touch("touchStart", ...from);
    await moveFingers(touch, from, to);
    await expect
      .poll(async () => (await viewOf(page)).width / before.width)
      .toBeCloseTo(2, 1);
    // The point of the display that was between the fingers is there still.
    const after = await viewOf(page);
    expect((before.x + 180 - after.x) / 2).toBeCloseTo(150, 0);
    expect((before.y + 130 - after.y) / 2).toBeCloseTo(100, 0);
    await touch("touchEnd");
    await noSelection(page);
    await expectNothingChanged(page);
  });

  test("leave one behind that moves nothing, and go on together", async ({
    page,
  }) => {
    await select(page, "one");
    const before = await viewOf(page);
    const element = await placeOnDisplay(page, "one");
    const on = await middleOf(outline(page, "one"));
    // Only all fingers together can be lifted with `fingersOn`.
    const finger = (type: string, pointerId: number, dx: number) =>
      outline(page, "one").dispatchEvent(type, {
        pointerId,
        pointerType: "touch",
        isPrimary: pointerId === 1,
        clientX: on.x + dx,
        clientY: on.y,
        buttons: 1,
        bubbles: true,
        composed: true,
      });
    await finger("pointerdown", 1, 0);
    await finger("pointerdown", 2, 100);
    await finger("pointermove", 2, 200);
    await expect
      .poll(async () => (await viewOf(page)).width / before.width)
      .toBeCloseTo(2, 2);
    const zoomed = await viewOf(page);
    await finger("pointerup", 2, 200);
    await finger("pointermove", 1, 60);
    await expectViewMoved(page, zoomed, 0, 0);

    await finger("pointerdown", 3, 160);
    await finger("pointermove", 1, 80);
    await finger("pointermove", 3, 180);
    await expectViewMoved(page, zoomed, 20, 0);
    await finger("pointerup", 1, 80);
    await finger("pointerup", 3, 180);
    expect((await placeOnDisplay(page, "one")).x / 2).toBeCloseTo(element.x, 0);
    await expectNothingChanged(page);
  });

  test("take back what the first one dragged", async ({ page }) => {
    await select(page, "one");
    const before = await placeOnDisplay(page, "one");
    const view = await viewOf(page);
    const from = await middleOf(outline(page, "one"));
    const first = { x: from.x + 40, y: from.y + 30 };
    const second = { x: from.x + 140, y: from.y + 30 };
    const touch = await fingersOn(page);
    await touch("touchStart", from);
    await moveFingers(touch, [from], [first]);
    await expect(button(page, "Save")).toBeEnabled();

    await touch("touchStart", first, second);
    await expectNothingChanged(page);
    expect((await placeOnDisplay(page, "one")).x).toBeCloseTo(before.x, 0);

    const apart = { x: second.x + 50, y: second.y };
    await moveFingers(touch, [first, second], [first, apart]);
    await expect
      .poll(async () => (await viewOf(page)).width / view.width)
      .toBeCloseTo(1.5, 1);
    await touch("touchEnd");
    await expectNothingChanged(page);
    await expect(outline(page, "one")).toHaveClass(/selected/);
  });

  test("keep changes from before unsaved", async ({ page }) => {
    await select(page, "one");
    await dragWithFinger(page, await middleOf(outline(page, "one")), 20, 0);
    await expect(button(page, "Save")).toBeEnabled();
    const from = await middleOf(outline(page, "one"));
    const first = { x: from.x + 30, y: from.y };
    const touch = await fingersOn(page);
    await touch("touchStart", from);
    await moveFingers(touch, [from], [first]);
    await touch("touchStart", first, { x: from.x + 120, y: from.y });
    await touch("touchEnd");
    await expect(button(page, "Save")).toBeEnabled();
    await button(page, "Undo").click();
    await expect(button(page, "Undo")).toBeDisabled();
  });
});

test.describe("in Basic", () => {
  const A = 0;
  const D = 3;
  const openWidgets = async (page: Page) => {
    await openWithWidgets(page, "A");
    await showStep(page, "Widgets");
    await button(page, "Reset").click();
    // The view was fitted a moment ago, or is about to be.
    await page.waitForTimeout(300);
  };
  const slotOf = (page: Page, region: number) => slots(page).nth(region);
  const release = async (page: Page) => {
    const view = await viewOf(page);
    await tap(page, { x: view.x - 20, y: view.y + 40 });
    await noSelection(page);
  };

  test("a finger moves the view over a region that is not selected", async ({
    page,
  }) => {
    await openWidgets(page);
    await release(page);
    const before = await viewOf(page);
    await dragWithFinger(page, await middleOf(slotOf(page, A)), 30, 20);
    await expectViewMoved(page, before, 30, 20);
    // So short a way is a tap for the browser.
    const again = await viewOf(page);
    await dragWithFinger(page, await middleOf(slotOf(page, A)), 10, 0);
    await expectViewMoved(page, again, 10, 0);
    await noSelection(page);
    expect(await widgetsInRegions(page)).toEqual(["sensor-card_1", "", "", ""]);
  });

  test("a finger drags the widget of the selected region", async ({ page }) => {
    await openWidgets(page);
    await release(page);
    await tap(page, await middleOf(slotOf(page, A)));
    await expect(slotOf(page, A)).toHaveClass(/selected/);
    const before = await viewOf(page);
    const from = await middleOf(slotOf(page, A));
    const to = await middleOf(slotOf(page, D));
    const touch = await fingersOn(page);
    await touch("touchStart", from);
    // Basic has no menu, so a finger that rests first still drags.
    await slotOf(page, A).dispatchEvent("contextmenu");
    await moveFingers(touch, [from], [to]);
    await expect(page.locator(".slot.target")).toHaveAttribute(
      "aria-label",
      "Region D"
    );
    await touch("touchEnd");
    await expectViewMoved(page, before, 0, 0);
    expect(await widgetsInRegions(page)).toEqual(["", "", "", "sensor-card_1"]);
  });

  test("a second finger puts the widget back", async ({ page }) => {
    await openWidgets(page);
    await tap(page, await middleOf(slotOf(page, A)));
    const from = await middleOf(slotOf(page, A));
    const to = await middleOf(slotOf(page, D));
    const touch = await fingersOn(page);
    await touch("touchStart", from);
    await moveFingers(touch, [from], [to]);
    await expect(page.locator(".ghost")).toBeVisible();
    await touch("touchStart", to, { x: to.x - 80, y: to.y });
    await expect(page.locator(".ghost")).toHaveCount(0);
    await touch("touchEnd");
    expect(await widgetsInRegions(page)).toEqual(["sensor-card_1", "", "", ""]);
  });

  test("on the Layout tab a finger moves the view over the cells and drags a line", async ({
    page,
  }) => {
    await openWidgets(page);
    await showStep(page, "Layout");
    const before = await viewOf(page);
    const cells = page.locator("ods-region-layer .cell");
    await dragWithFinger(page, await middleOf(cells.first()), 10, 0);
    await expectViewMoved(page, before, 10, 0);
    await expect(page.locator(".cell.corner")).toHaveCount(0);

    const line = divider(page, "Line between columns 1 and 2");
    const at = Number(await line.getAttribute("aria-valuenow"));
    const piece = await line.locator(".piece").first().boundingBox();
    if (!piece) throw new Error("The line is not visible");
    const view = await viewOf(page);
    await dragWithFinger(
      page,
      { x: piece.x + piece.width / 2, y: piece.y + piece.height / 4 },
      -60,
      0
    );
    await expect
      .poll(async () => Number(await line.getAttribute("aria-valuenow")))
      .toBeLessThan(at - 20);
    await expectViewMoved(page, view, 0, 0);

    await tap(page, await middleOf(cells.first()));
    await expect(page.locator(".cell.corner")).toHaveCount(1);
  });
});

test.describe("another pointer during a drag", () => {
  const holdWithMouse = async (page: Page, from: Point, to: Point) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 5 });
  };
  const expectBack = async (page: Page, id: string, before: Point) => {
    await expect
      .poll(async () => (await placeOnDisplay(page, id)).x)
      .toBeCloseTo(before.x, 0);
    expect((await placeOnDisplay(page, id)).y).toBeCloseTo(before.y, 0);
  };
  const moved = ({ x, y }: Point, dx: number, dy: number): Point => ({
    x: x + dx,
    y: y + dy,
  });
  /** A later drag that Escape ends must leave `Save` as it is. */
  const dragAndEscape = async (page: Page, id: string) => {
    await select(page, id);
    const at = await middleOf(outline(page, id));
    await holdWithMouse(page, at, moved(at, 30, 20));
    await page.keyboard.press("Escape");
    await page.mouse.up();
  };

  test("a finger beside takes back what the mouse dragged", async ({
    page,
  }) => {
    await openBoxes(page);
    await select(page, "one");
    const before = await placeOnDisplay(page, "one");
    const from = await middleOf(outline(page, "one"));
    await holdWithMouse(page, from, moved(from, 40, 30));
    await expect(button(page, "Save")).toBeEnabled();

    const view = await viewOf(page);
    await tap(page, { x: view.x - 40, y: view.y + 50 });

    await expectBack(page, "one", before);
    await expectNothingChanged(page);
    const later = moved(from, 80, 60);
    await page.mouse.move(later.x, later.y);
    await page.mouse.up();
    await expectBack(page, "one", before);
    await expectNothingChanged(page);
    await dragAndEscape(page, "two");
    await expectNothingChanged(page);
  });

  test("the mouse takes back what a finger dragged, and older changes stay", async ({
    page,
  }) => {
    await openBoxes(page);
    await select(page, "one");
    await dragWithFinger(page, await middleOf(outline(page, "one")), 20, 0);
    await expect(button(page, "Undo")).toBeEnabled();
    const before = await placeOnDisplay(page, "one");
    const from = await middleOf(outline(page, "one"));
    const touch = await fingersOn(page);
    await touch("touchStart", from);
    await moveFingers(touch, [from], [moved(from, 40, 30)]);

    const view = await viewOf(page);
    await page.mouse.click(view.x - 40, view.y + 50);

    await expectBack(page, "one", before);
    await touch("touchEnd");
    await expectBack(page, "one", before);
    await dragAndEscape(page, "two");
    await expect(button(page, "Save")).toBeEnabled();
    await button(page, "Undo").click();
    await expect(button(page, "Undo")).toBeDisabled();
  });

  test("a drag that takes over starts from where the element was", async ({
    page,
  }) => {
    await openBoxes(page);
    await select(page, "one");
    const before = await placeOnDisplay(page, "one");
    const from = await middleOf(outline(page, "one"));
    await holdWithMouse(page, from, moved(from, 60, 0));
    await dragWithFinger(page, from, 0, 40);
    await page.mouse.up();

    await expect
      .poll(async () => (await placeOnDisplay(page, "one")).y - before.y)
      .toBeGreaterThan(30);
    expect((await placeOnDisplay(page, "one")).x).toBeCloseTo(before.x, 0);
    await button(page, "Undo").click();
    await expect(button(page, "Undo")).toBeDisabled();
    await expectBack(page, "one", before);
  });

  for (const first of ["mouse", "finger"]) {
    test(`in Basic takes back what the ${first} dragged`, async ({ page }) => {
      await openWithWidgets(page, "AB");
      await showStep(page, "Widgets");
      await button(page, "Reset").click();
      await page.waitForTimeout(300);
      const [a, b, , d] = await Promise.all(
        [0, 1, 2, 3].map((index) => middleOf(slots(page).nth(index)))
      );
      await tap(page, a);
      await expect(slots(page).first()).toHaveClass(/selected/);
      const touch = await fingersOn(page);
      if (first === "mouse") {
        await holdWithMouse(page, a, d);
      } else {
        await touch("touchStart", a);
        await moveFingers(touch, [a], [d]);
      }
      await expect(page.locator(".ghost")).toBeVisible();

      if (first === "mouse") await tap(page, b);
      else await page.mouse.click(b.x, b.y);

      await expect(page.locator(".ghost")).toHaveCount(0);
      await page.mouse.up();
      if (first === "finger") await touch("touchEnd");
      await expect(page.locator(".ghost")).toHaveCount(0);
      expect(await widgetsInRegions(page)).toEqual([
        "sensor-card_1",
        "sensor-card_2",
        "",
        "",
      ]);
    });
  }

  test("a tap in the tree ends the drag of a row and moves nothing", async ({
    page,
  }) => {
    await openBoxes(page);
    const order = () =>
      page
        .locator(".layer-row")
        .evaluateAll((rows) =>
          rows.map((one) => (one as HTMLElement).dataset.itemId)
        );
    const before = await order();
    const from = await middleOf(row(page, "one"));
    const to = await middleOf(row(page, "fixed"));
    await holdWithMouse(page, from, { x: to.x, y: to.y + 10 });
    await expect(page.locator(".drop-before, .drop-after")).toHaveCount(1);

    await tap(page, await middleOf(row(page, "group")));
    expect(await order()).toEqual(before);
    await page.mouse.up();
    await page.waitForTimeout(200);
    expect(await order()).toEqual(before);
    await expectNothingChanged(page);
  });

  test("a finger ends the drag of a new element, which is not added", async ({
    page,
  }) => {
    await openBoxes(page);
    const view = await viewOf(page);
    const from = await middleOf(libraryItem(page, "Rectangle"));
    await holdWithMouse(page, from, moved(view, 190, 20));
    await expect(page.locator(".canvas-stage")).toHaveClass(/accepting-drop/);

    await tap(page, moved(view, -40, 50));

    await expect(page.locator(".canvas-stage")).not.toHaveClass(
      /accepting-drop/
    );
    await page.mouse.up();
    await expectNothingChanged(page);
  });
});

test("leaving the Design tab takes a drag back", async ({ page }) => {
  await openBoxes(page);
  await select(page, "one");
  const before = await placeOnDisplay(page, "one");
  const from = await middleOf(outline(page, "one"));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 30, { steps: 5 });
  await expect(button(page, "Save")).toBeEnabled();

  await page.keyboard.press("Control+e");
  await expect(page.locator(".canvas")).toHaveCount(0);
  await expect(button(page, "Save")).toBeDisabled();
  await page.mouse.up();
  await page.keyboard.press("Control+e");

  await expect(outline(page, "one")).toBeVisible();
  expect((await placeOnDisplay(page, "one")).x).toBeCloseTo(before.x, 0);
  await expectNothingChanged(page);
});
