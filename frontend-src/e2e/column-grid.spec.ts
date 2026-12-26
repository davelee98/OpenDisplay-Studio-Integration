import { parse } from "yaml";
import { expect, test, type Page } from "@playwright/test";
import {
  exportAs,
  openDashboard,
  openGallery,
  withoutRandomUuid,
} from "./helpers";
import {
  board,
  button,
  container,
  outline,
  placeOf,
  row,
} from "./layout-helpers";
import { dragWithFinger } from "./touch-helpers";
import type { ItemBounds, StudioItem } from "../src/types";

/** Snapping to columns and rows, and showing them on the canvas. */

test.use({ hasTouch: true });

const rectangle = (id: string, box: ItemBounds): StudioItem => ({
  id,
  name: id,
  kind: "primitive",
  locked: false,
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
const ITEMS = [
  rectangle("one", { x: 45, y: 30, width: 50, height: 40 }),
  container(
    "group",
    "group",
    160,
    undefined,
    [rectangle("inside", { x: 0, y: 0, width: 50, height: 60 })],
    { x: 240, width: 50, height: 60, grouped: true }
  ),
];
/** Columns start at 10, 75, 140 … and end at 65, 130, 195 …; rows start at 10, 82, 155, 227. */
const COLUMN_GRID = { columns: 6, rows: 4, margin: 10, gap: 10 };
const DASHBOARDS = [
  board("Plain", ITEMS),
  board("Columns", ITEMS, { columnGrid: COLUMN_GRID }),
];

const grid = (page: Page) => page.locator("ods-column-grid");
const field = (page: Page, key: string) =>
  page.locator(`ods-inspector input[data-field="${key}"]`);
const select = async (page: Page, id: string) => {
  await row(page, id).click();
  await expect(outline(page, id)).toHaveClass(/selected/);
};
const open = async (page: Page, name: string) => {
  await openDashboard(page, name);
  await button(page, "1×").click();
};
const middleOf = async (page: Page, id: string) => {
  const box = await outline(page, id).boundingBox();
  if (!box) throw new Error(`${id} is not visible`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const drag = async (
  page: Page,
  from: { x: number; y: number },
  dx: number,
  dy: number
) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 6 });
  await page.mouse.up();
};
const storedDisplay = async (page: Page) =>
  parse((await exportAs(page, "YAML")).text).dashboard.display;

test.beforeEach(async ({ page }) => {
  await withoutRandomUuid(page);
  await page.addInitScript((dashboards) => {
    window.__ODS_PROMO__ = { dashboards };
  }, DASHBOARDS);
  await openGallery(page);
});

test("columns are chosen in the properties of the dashboard, and move nothing", async ({
  page,
}) => {
  await open(page, "Plain");
  const before = await placeOf(outline(page, "one"));
  await expect(grid(page)).toHaveCount(0);

  await button(page, "Columns").click();

  await expect(grid(page)).toBeVisible();
  await expect(field(page, "columns")).toHaveValue("12");
  await expect(field(page, "rows")).toHaveValue("8");
  await expect(field(page, "snapSize")).toHaveCount(0);
  await expect(page.locator(".grid-size")).toHaveText(
    "A column is 24–25 px wide and a row 28–29 px high."
  );
  await expect(button(page, "Snap 12 × 8")).toBeVisible();

  await field(page, "columns").fill("6");
  await field(page, "columns").press("Enter");
  await expect(grid(page).locator(".column")).toHaveCount(6);
  expect(await placeOf(outline(page, "one"))).toEqual(before);
  expect((await storedDisplay(page)).columnGrid).toEqual({
    columns: 6,
    rows: 8,
    margin: 8,
    gap: 8,
  });

  await button(page, "Undo").click();
  await expect(field(page, "columns")).toHaveValue("12");
  await button(page, "Pixels").click();
  await expect(grid(page)).toHaveCount(0);
  await expect(field(page, "snapSize")).toHaveValue("5");
  expect(await storedDisplay(page)).not.toHaveProperty("columnGrid");
});

test("a grid without room says so, and elements snap to pixels", async ({
  page,
}) => {
  await open(page, "Columns");

  await field(page, "gap").fill("200");
  await field(page, "gap").press("Enter");

  await expect(
    page.getByText("There is no room for these columns")
  ).toBeVisible();
  await expect(grid(page)).toHaveCount(0);
  await expect(button(page, "Snap 5px")).toBeVisible();
});

test("a dragged element goes to a column and a row, but not with Ctrl", async ({
  page,
}) => {
  await open(page, "Columns");
  const middle = await middleOf(page, "one");

  // To 71 and 77; a column starts at 75 and a row at 82.
  await drag(page, middle, 26, 47);
  expect(await placeOf(outline(page, "one"))).toEqual([75, 82, 50, 40]);
  await button(page, "Undo").click();
  await expect(button(page, "Undo")).toBeDisabled();

  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.keyboard.down("Control");
  await page.mouse.move(middle.x + 26, middle.y + 47, { steps: 6 });
  await page.mouse.up();
  await page.keyboard.up("Control");
  expect(await placeOf(outline(page, "one"))).toEqual([71, 77, 50, 40]);
});

const PULLED = [
  { id: "one", start: 75, end: 130 },
  { id: "group", start: 270, end: 325 },
];
for (const { id, start, end } of PULLED) {
  test(`a finger and a mouse pull ${id} to the same column`, async ({
    page,
  }) => {
    await open(page, "Columns");
    await select(page, id);

    await dragWithFinger(page, await middleOf(page, id), 26, 0);
    await expect
      .poll(async () => (await placeOf(outline(page, id)))[0])
      .toBe(start);
    await button(page, "Undo").click();
    await drag(page, await middleOf(page, id), 26, 0);
    expect((await placeOf(outline(page, id)))[0]).toBe(start);
  });

  test(`the right side of ${id} goes to the end of a column`, async ({
    page,
  }) => {
    await open(page, "Columns");
    await select(page, id);
    const [left, , width] = await placeOf(outline(page, id));
    const handle = await outline(page, id)
      .locator('[data-resize-handle="e"]')
      .boundingBox();
    if (!handle) throw new Error("The handle is not visible");
    const at = {
      x: handle.x + handle.width - 1,
      y: handle.y + handle.height / 2,
    };

    // To 6 pixels before the end of a column.
    await drag(page, at, end - 6 - left - width, 0);

    const [x, , after] = await placeOf(outline(page, id));
    expect([x, x + after]).toEqual([left, end]);
  });
}

test("Shift and an arrow go from column to column", async ({ page }) => {
  await open(page, "Columns");
  await outline(page, "one").click();
  const pressTo = async (key: string, place: number[]) => {
    await page.keyboard.press(key);
    await expect
      .poll(async () => (await placeOf(outline(page, "one"))).slice(0, 2))
      .toEqual(place);
  };

  await pressTo("Shift+ArrowRight", [75, 30]);
  await pressTo("Shift+ArrowRight", [140, 30]);
  await pressTo("Shift+ArrowDown", [140, 82]);
  await pressTo("Shift+ArrowLeft", [75, 82]);
  await pressTo("ArrowLeft", [74, 82]);
});

test("without the Grid button the columns show while something moves", async ({
  page,
}) => {
  await open(page, "Columns");
  const middle = await middleOf(page, "one");
  await button(page, "Grid").click();
  await expect(grid(page)).toHaveCount(0);

  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x + 30, middle.y, { steps: 4 });
  await expect(grid(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(grid(page)).toHaveCount(0);
  await page.mouse.up();
});

test("the columns turn with the display", async ({ page }) => {
  await open(page, "Columns");
  await page.locator("ods-header").getByText("400 × 300").first().click();
  const dialog = page.locator("ods-dashboard-settings");
  await dialog.getByLabel(/90/).first().click();
  await dialog.getByRole("button", { name: "Apply" }).click();

  await expect(grid(page).locator(".column")).toHaveCount(4);
  await expect(grid(page).locator(".row")).toHaveCount(6);
});
