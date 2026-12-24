import { expect, test, type Page } from "@playwright/test";
import {
  openWithWidgets,
  showStep,
  slots,
  undo,
  widgetsInRegions,
} from "./basic-helpers";

/** Moving a widget of a basic dashboard to another region: by dragging and with the keyboard. */

const A = 0;
const B = 1;
const D = 3;

interface Point {
  x: number;
  y: number;
}

/** A place in the middle of a region, given by the position of its letter. */
const middleOf = async (page: Page, region: number): Promise<Point> => {
  const box = await slots(page).nth(region).boundingBox();
  if (!box) throw new Error("The region is not visible");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Takes the widget of a region and holds it over a point, without letting go. */
const holdOver = async (page: Page, region: number, target: Point) => {
  const start = await middleOf(page, region);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 6 });
};

const drag = async (page: Page, from: number, to: number) => {
  await holdOver(page, from, await middleOf(page, to));
  await page.mouse.up();
};

const openToMove = async (page: Page, letters: string) => {
  await openWithWidgets(page, letters);
  await showStep(page, "Widgets");
};

const target = (page: Page) => page.locator("ods-region-layer .slot.target");
const ghost = (page: Page) => page.locator("ods-region-layer .ghost");
const selected = (page: Page) =>
  page.locator("ods-region-layer .slot.selected");
const status = (page: Page) =>
  page.locator("ods-region-layer").getByRole("status");

/** The transform of the view, which moves when the canvas is panned. */
const view = (page: Page) =>
  page.locator(".canvas-viewport").getAttribute("style");

test("a widget is dragged to a free region, and stays selected there", async ({
  page,
}) => {
  await openToMove(page, "AB");
  const before = await view(page);

  await holdOver(page, A, await middleOf(page, D));
  await expect(ghost(page)).toContainText("sensor-card_1");
  await expect(target(page)).toHaveAttribute("aria-label", "Region D");
  await expect(target(page)).toContainText("Move here");
  await page.mouse.up();

  await expect(ghost(page)).toHaveCount(0);
  await expect(selected(page)).toHaveAttribute("aria-label", "Region D");
  await expect(page.locator("ods-inspector")).toContainText("sensor-card_1");
  await expect(status(page)).toHaveText("sensor-card_1 moved to region D");
  expect(await view(page)).toBe(before);
  expect(await widgetsInRegions(page)).toEqual([
    "",
    "sensor-card_2",
    "",
    "sensor-card_1",
  ]);
});

test("dropped on a taken region the two swap, and one undo puts both back", async ({
  page,
}) => {
  await openToMove(page, "AB");

  await holdOver(page, A, await middleOf(page, B));
  await expect(target(page)).toContainText("Swap with sensor-card_2");
  await page.mouse.up();

  await expect(status(page)).toHaveText(
    "sensor-card_1 moved to region B, sensor-card_2 to region A"
  );
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_2",
    "sensor-card_1",
    "",
    "",
  ]);
  await undo(page).click();
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
    "",
    "",
  ]);
});

test("the picture shows the widgets in their new places", async ({ page }) => {
  await openToMove(page, "A");
  const picture = page.getByAltText("Authoritative rendered display preview");
  const before = await picture.getAttribute("src");

  await drag(page, A, D);

  await expect(picture).not.toHaveAttribute("src", before ?? "");
  const call = await page.evaluate(() =>
    window.__ODS_E2E__
      .calls()
      .findLast((sent) => sent.type === "opendisplay_studio/compose_preview")
  );
  const items = (call?.dashboard as { items: { region: string }[] }).items;
  expect(items.map(({ region }) => region)).toEqual(["region-4"]);
});

test("dropped outside, on its own region or after Escape nothing changes", async ({
  page,
}) => {
  await openToMove(page, "AB");
  await slots(page).nth(B).click();
  const start = await middleOf(page, A);

  await holdOver(page, A, { x: 5, y: 400 });
  await expect(target(page)).toHaveCount(0);
  await page.mouse.up();
  await holdOver(page, A, { x: start.x + 20, y: start.y + 20 });
  await expect(target(page)).toHaveCount(0);
  await page.mouse.up();
  await holdOver(page, A, await middleOf(page, D));
  await page.keyboard.press("Escape");
  await expect(ghost(page)).toHaveCount(0);
  await page.mouse.move(start.x, start.y);
  await page.mouse.up();

  // No click came out of it either: the other region is still the selected one.
  await expect(selected(page)).toHaveAttribute("aria-label", "Region B");
  await undo(page).click();
  // The only thing to undo is adding the second widget.
  expect(await widgetsInRegions(page)).toEqual(["sensor-card_1", "", "", ""]);
});

test("a panel over the canvas is not a region", async ({ page }) => {
  await openToMove(page, "A");
  // Zoomed in, the regions reach under the panels beside the canvas.
  await page.getByRole("button", { name: "3×" }).click();
  const inspector = await page.locator("ods-inspector aside").boundingBox();
  if (!inspector) throw new Error("The inspector is not visible");
  const stage = await page.locator(".canvas-stage").boundingBox();
  if (!stage) throw new Error("The canvas is not visible");

  await page.mouse.move(stage.x + 40, stage.y + 40);
  await page.mouse.down();
  await page.mouse.move(inspector.x + 60, stage.y + 60, { steps: 6 });
  await expect(ghost(page)).toHaveCount(1);
  await expect(target(page)).toHaveCount(0);
  await page.mouse.up();

  await expect(ghost(page)).toHaveCount(0);
  await expect(status(page)).toHaveText("");
});

test("a click still selects, and an empty region cannot be dragged", async ({
  page,
}) => {
  await openToMove(page, "AB");

  await slots(page).nth(A).click();
  await expect(selected(page)).toHaveAttribute("aria-label", "Region A");
  await holdOver(page, D, await middleOf(page, B));
  await expect(ghost(page)).toHaveCount(0);
  await page.mouse.up();

  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
    "",
    "",
  ]);
});

for (const key of ["Space", "Control"]) {
  test(`${key} and drag moves the view and no widget`, async ({ page }) => {
    await openToMove(page, "A");
    await slots(page).nth(A).click();
    // The focus goes with the widget, and Space still belongs to the view.
    await page.keyboard.press("ArrowRight");
    await expect(selected(page)).toHaveAttribute("aria-label", "Region B");
    const before = await view(page);

    await page.keyboard.down(key);
    await holdOver(page, B, await middleOf(page, D));
    await expect(ghost(page)).toHaveCount(0);
    await page.mouse.up();
    await page.keyboard.up(key);

    expect(await view(page)).not.toBe(before);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    expect(await widgetsInRegions(page)).toEqual(["", "sensor-card_1", "", ""]);
  });
}

test("a finger drags a widget too", async ({ page }) => {
  await openToMove(page, "A");
  const from = await middleOf(page, A);
  const to = await middleOf(page, D);
  const touches = await page.context().newCDPSession(page);
  const touch = (type: string, points: Point[]) =>
    touches.send("Input.dispatchTouchEvent", {
      type: type as "touchStart",
      touchPoints: points,
    });

  await touch("touchStart", [from]);
  for (const step of [0.25, 0.5, 0.75, 1]) {
    await touch("touchMove", [
      {
        x: from.x + (to.x - from.x) * step,
        y: from.y + (to.y - from.y) * step,
      },
    ]);
  }
  await expect(target(page)).toHaveAttribute("aria-label", "Region D");
  await touch("touchEnd", []);

  expect(await widgetsInRegions(page)).toEqual(["", "", "", "sensor-card_1"]);
});

test("an arrow key moves the selected widget on, and one undo is one step back", async ({
  page,
}) => {
  await openToMove(page, "AB");
  await slots(page).nth(A).click();
  const before = await view(page);

  await page.keyboard.press("ArrowRight");
  await expect(slots(page).nth(B)).toBeFocused();
  await expect(status(page)).toHaveText(
    "sensor-card_1 moved to region B, sensor-card_2 to region A"
  );
  await page.keyboard.press("ArrowDown");
  await expect(slots(page).nth(D)).toBeFocused();
  await expect(status(page)).toHaveText("sensor-card_1 moved to region D");
  // At the edge of the display there is nowhere to go.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(selected(page)).toHaveAttribute("aria-label", "Region D");
  expect(await view(page)).toBe(before);

  await undo(page).click();
  await expect(selected(page)).toHaveAttribute("aria-label", "Region B");
  await expect(status(page)).toHaveText("");
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_2",
    "sensor-card_1",
    "",
    "",
  ]);
});

test("a key that is held moves the widget once", async ({ page }) => {
  await openWithWidgets(page, "A");
  const columns = page
    .locator("ods-layout-panel")
    .getByRole("spinbutton", { name: "Columns" });
  await columns.fill("4");
  await columns.press("Enter");
  await showStep(page, "Widgets");
  await slots(page).nth(A).click();

  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("ArrowRight");
  await page.keyboard.up("ArrowRight");

  await expect(selected(page)).toHaveAttribute("aria-label", "Region B");
});

test("arrow keys move nothing while typing or on the Layout tab", async ({
  page,
}) => {
  await openToMove(page, "A");
  await slots(page).nth(A).click();
  const search = page.locator("ods-library").getByRole("searchbox");
  await search.fill("card");
  await search.press("ArrowLeft");
  await showStep(page, "Layout");
  await page.keyboard.press("ArrowRight");

  expect(await widgetsInRegions(page)).toEqual(["sensor-card_1", "", "", ""]);
});

test("a moved widget keeps its new place when the layout changes", async ({
  page,
}) => {
  await openToMove(page, "AB");
  await drag(page, A, D);
  await showStep(page, "Layout");

  await page
    .locator("ods-layout-panel")
    .getByRole("radio", { name: "Two rows", exact: true })
    .click();

  // In reading order the second widget is the first one now.
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_2",
    "sensor-card_1",
  ]);
});

test("the help names the arrow keys by what they do here", async ({ page }) => {
  await openToMove(page, "A");
  await slots(page).nth(A).click();

  await page.keyboard.press("?");

  await expect(
    page.getByRole("dialog", { name: "Keyboard shortcuts" })
  ).toContainText("Move to the region on the left");
});
