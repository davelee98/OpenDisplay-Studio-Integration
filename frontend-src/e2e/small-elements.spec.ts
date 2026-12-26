import { expect, test, type Page } from "@playwright/test";
import { openDashboard, openGallery, withoutRandomUuid } from "./helpers";
import {
  board,
  button,
  childrenOf,
  container,
  items,
  outline,
  row,
  text,
} from "./layout-helpers";
import { RESIZE_HANDLES } from "../src/resize";
import type { ItemBounds, StudioItem } from "../src/types";

/** Elements that are hardly larger on the screen than the handles around them. */

type Primitive = Extract<StudioItem, { kind: "primitive" }>["primitive"];

const primitive = (
  id: string,
  name: string,
  fields: Primitive
): StudioItem => ({
  id,
  name,
  kind: "primitive",
  locked: false,
  hidden: false,
  primitive: fields,
});
const rectangle = (id: string, name: string, box: ItemBounds): StudioItem =>
  primitive(id, name, {
    type: "rectangle",
    x_start: box.x,
    y_start: box.y,
    x_end: box.x + box.width - 1,
    y_end: box.y + box.height - 1,
    fill: "black",
  });
const label = (id: string, name: string, x: number, y: number): StudioItem =>
  primitive(id, name, { type: "text", value: name, x, y, size: 20 });
const dot = (x: number, y: number) => ({ x, y, width: 12, height: 12 });

const FREE = [
  label("text", "Text", 100, 50),
  primitive("icon", "Icon", {
    type: "icon",
    value: "home",
    x: 160,
    y: 50,
    size: 16,
  }),
  primitive("bar", "Bar", {
    type: "progress_bar",
    x_start: 200,
    y_start: 50,
    x_end: 330,
    y_end: 83,
    progress: 50,
  }),
  rectangle("lying-1px", "Lying", { x: 90, y: 110, width: 100, height: 1 }),
  rectangle("standing-1px", "Standing", {
    x: 230,
    y: 100,
    width: 1,
    height: 60,
  }),
  rectangle("box", "Box", { x: 160, y: 156, width: 12, height: 8 }),
  rectangle("large", "Large", { x: 210, y: 180, width: 100, height: 70 }),
];
const HOLDERS = [
  container(
    "group",
    "Group",
    30,
    undefined,
    [rectangle("in-group", "In group", dot(0, 0))],
    { x: 60, width: 14, height: 14, grouped: true }
  ),
  container("box", "Box", 100, undefined, [
    rectangle("nested", "Nested", dot(30, 20)),
  ]),
  container("row", "Row", 200, { display: "flex", gap: 20 }, [
    rectangle("first", "First", dot(0, 0)),
    rectangle("second", "Second", dot(0, 0)),
  ]),
];
const DIVIDERS = [
  container(
    "column",
    "Column",
    20,
    { display: "flex", direction: "column", align: "start", gap: 10 },
    [
      rectangle("lying", "Lying", { x: 0, y: 0, width: 60, height: 1 }),
      rectangle("below", "Below", { x: 0, y: 0, width: 30, height: 20 }),
    ],
    { height: 120 }
  ),
  container(
    "row",
    "Row",
    180,
    { display: "flex", align: "start", gap: 10 },
    [
      rectangle("standing", "Standing", { x: 0, y: 0, width: 1, height: 40 }),
      rectangle("beside", "Beside", { x: 0, y: 0, width: 30, height: 20 }),
    ],
    { height: 100 }
  ),
];
const POINTS = [
  primitive("polygon", "Polygon", {
    type: "polygon",
    points: [
      [150, 100],
      [190, 100],
      [190, 140],
      [150, 140],
    ],
    fill: "black",
  }),
  primitive("stroke", "Stroke", {
    type: "line",
    x_start: 250,
    y_start: 100,
    x_end: 290,
    y_end: 100,
    width: 2,
    fill: "black",
  }),
];
const DASHBOARDS = [
  board("Free", FREE, { snapSize: 1 }),
  board("Holders", HOLDERS, { snapSize: 1 }),
  board("Dividers", DIVIDERS, { snapSize: 1 }),
  board("Points", POINTS, { snapSize: 1 }),
  board("Turned", [text("turned", "Turned", 30)], { snapSize: 1 }),
];

const frameOf = async (page: Page, id: string): Promise<ItemBounds> => {
  const box = await outline(page, id).boundingBox();
  if (!box) throw new Error(`${id} is not visible`);
  return box;
};
const middleOf = ({ x, y, width, height }: ItemBounds) => ({
  x: x + width / 2,
  y: y + height / 2,
});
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
const zoomTo = (page: Page, name: string) => button(page, name).click();
/** Selects an element as a user does who then wants to move it. */
const select = async (page: Page, id: string) => {
  await row(page, id).click();
  await expect(outline(page, id)).toHaveClass(/selected/);
};
/** A drag is one step, so nothing is left to undo after it. */
const undoOnlyStep = async (page: Page) => {
  await button(page, "Undo").click();
  await expect(button(page, "Undo")).toBeDisabled();
};
const expectSameSize = (after: ItemBounds, before: ItemBounds) => {
  expect(after.width).toBeCloseTo(before.width, 0);
  expect(after.height).toBeCloseTo(before.height, 0);
};

test.beforeEach(async ({ page }) => {
  await withoutRandomUuid(page);
  await page.addInitScript((dashboards) => {
    window.__ODS_PROMO__ = { dashboards };
  }, DASHBOARDS);
  await openGallery(page);
});

for (const zoom of ["0.5×", "1×", "3×"]) {
  for (const id of [
    "text",
    "icon",
    "bar",
    "lying-1px",
    "standing-1px",
    "box",
    "large",
  ]) {
    test(`a selected ${id} is moved by its middle at ${zoom}`, async ({
      page,
    }) => {
      await openDashboard(page, "Free");
      await zoomTo(page, zoom);
      await select(page, id);
      const before = await frameOf(page, id);

      await drag(page, middleOf(before), 40, 30);

      await expect
        .poll(async () => (await frameOf(page, id)).x - before.x)
        .toBeGreaterThan(25);
      const after = await frameOf(page, id);
      expect(after.y - before.y).toBeGreaterThan(20);
      expectSameSize(after, before);
      await undoOnlyStep(page);
    });
  }

  for (const id of ["box", "lying-1px", "bar", "large"]) {
    test(`every handle of a ${id} resizes it at ${zoom}`, async ({ page }) => {
      await openDashboard(page, "Free");
      await zoomTo(page, zoom);
      await select(page, id);
      const before = await frameOf(page, id);

      for (const handle of RESIZE_HANDLES) {
        const square = await outline(page, id)
          .locator(`[data-resize-handle="${handle}"]`)
          .boundingBox();
        if (!square) throw new Error(`No handle ${handle}`);
        const across = Number(/e/.test(handle)) - Number(/w/.test(handle));
        const down = Number(/s/.test(handle)) - Number(/n/.test(handle));
        await drag(page, middleOf(square), across * 24, down * 24);

        const after = await frameOf(page, id);
        const wider = after.width - before.width;
        const higher = after.height - before.height;
        expect(wider > 8, `${handle}: ${wider} wider`).toBe(across !== 0);
        expect(higher > 8, `${handle}: ${higher} higher`).toBe(down !== 0);
        await undoOnlyStep(page);
      }
    });
  }
}

const RADIUS_OF_FINGER = 12;
/** Puts a finger down, moves it or, without a place, lifts it. */
const fingerOn = async (page: Page) => {
  const browser = await page.context().newCDPSession(page);
  const finger = { radiusX: RADIUS_OF_FINGER, radiusY: RADIUS_OF_FINGER };
  return (
    type: "touchStart" | "touchMove" | "touchEnd",
    at?: { x: number; y: number }
  ) =>
    browser.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: at ? [{ ...at, ...finger }] : [],
    });
};
/** Drags with a finger, whose press a browser likes to give to a button that is close. */
const dragWithFinger = async (
  page: Page,
  from: { x: number; y: number },
  dx: number,
  dy: number
) => {
  const touch = await fingerOn(page);
  await touch("touchStart", from);
  for (const share of [0.25, 0.5, 0.75, 1]) {
    await touch("touchMove", {
      x: from.x + dx * share,
      y: from.y + dy * share,
    });
  }
  await touch("touchEnd");
};
const tap = async (page: Page, at: { x: number; y: number }, times = 1) => {
  const touch = await fingerOn(page);
  for (let count = 0; count < times; count += 1) {
    await touch("touchStart", at);
    await touch("touchEnd");
  }
};

for (const id of ["text", "lying-1px", "box"]) {
  test(`a finger in the middle of a small ${id} moves it, one on a handle resizes it`, async ({
    page,
  }) => {
    await openDashboard(page, "Free");
    await zoomTo(page, "0.5×");
    await select(page, id);
    const before = await frameOf(page, id);

    await dragWithFinger(page, middleOf(before), 40, 0);
    await expect
      .poll(async () => (await frameOf(page, id)).x - before.x)
      .toBeGreaterThan(25);
    expectSameSize(await frameOf(page, id), before);
    await undoOnlyStep(page);

    const square = await outline(page, id)
      .locator('[data-resize-handle="e"]')
      .boundingBox();
    if (!square) throw new Error("The handle is not visible");
    await dragWithFinger(page, middleOf(square), 24, 0);
    await expect
      .poll(async () => (await frameOf(page, id)).width - before.width)
      .toBeGreaterThan(8);
    await undoOnlyStep(page);
  });
}

test("the squares around a small element do not cover it or each other", async ({
  page,
}) => {
  await openDashboard(page, "Free");
  await zoomTo(page, "1×");
  await select(page, "box");
  const squares = await outline(page, "box")
    .locator("[data-resize-handle]")
    .evaluateAll((all) =>
      all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect)
    );

  const { x, y } = middleOf(await frameOf(page, "box"));
  for (const [index, one] of squares.entries()) {
    const covers =
      one.left < x && one.right > x && one.top < y && one.bottom > y;
    expect(covers, `square ${index} covers the middle`).toBe(false);
    for (const other of squares.slice(index + 1)) {
      const width =
        Math.min(one.right, other.right) - Math.max(one.left, other.left);
      const height =
        Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top);
      expect(Math.min(width, height)).toBeLessThanOrEqual(1.01);
    }
  }
});

test("a small group and a small element in a container are moved too", async ({
  page,
}) => {
  await openDashboard(page, "Holders");
  await zoomTo(page, "1×");
  for (const id of ["group", "nested"]) {
    await select(page, id);
    const before = await frameOf(page, id);
    await drag(page, middleOf(before), 40, 5);
    const after = await frameOf(page, id);
    expect(after.x - before.x, id).toBeGreaterThan(25);
    expectSameSize(after, before);
    await undoOnlyStep(page);
  }
});

test("a small element of a row is dragged to another place in it", async ({
  page,
}) => {
  await openDashboard(page, "Holders");
  await zoomTo(page, "1×");
  await select(page, "first");

  await drag(page, middleOf(await frameOf(page, "first")), 60, 0);

  await expect
    .poll(async () => (await childrenOf(page, "row")).map(({ id }) => id))
    .toEqual(["second", "first"]);
  await undoOnlyStep(page);
});

test("the handle of a small element of a row resizes it", async ({ page }) => {
  await openDashboard(page, "Holders");
  await zoomTo(page, "1×");
  await select(page, "first");
  const first = await frameOf(page, "first");
  const handle = await page.locator('[data-resize-handle="e"]').boundingBox();
  if (!handle) throw new Error("The handle is not visible");

  await drag(page, middleOf(handle), 14, 0);

  await expect
    .poll(async () => (await frameOf(page, "first")).width - first.width)
    .toBeGreaterThan(8);
  await undoOnlyStep(page);
});

for (const { id, parent, order, by } of [
  { id: "lying", parent: "column", order: ["below", "lying"], by: [5, 50] },
  { id: "standing", parent: "row", order: ["beside", "standing"], by: [60, 5] },
]) {
  test(`a divider of 1 px is dragged to another place in a ${parent}`, async ({
    page,
  }) => {
    await openDashboard(page, "Dividers");
    await zoomTo(page, "1×");
    await select(page, id);

    await drag(page, middleOf(await frameOf(page, id)), by[0], by[1]);

    await expect
      .poll(async () => (await childrenOf(page, parent)).map((one) => one.id))
      .toEqual(order);
    await undoOnlyStep(page);
  });
}

for (const id of ["polygon", "stroke"]) {
  test(`a finger in the middle of a small ${id} moves it and changes no point`, async ({
    page,
  }) => {
    await openDashboard(page, "Points");
    await zoomTo(page, "1×");
    await select(page, id);
    const before = await frameOf(page, id);

    await dragWithFinger(page, middleOf(before), 40, 0);

    await expect
      .poll(async () => (await frameOf(page, id)).x - before.x)
      .toBeGreaterThan(25);
    expectSameSize(await frameOf(page, id), before);
    await undoOnlyStep(page);
  });
}

test("a finger that taps a small polygon twice adds and removes no point", async ({
  page,
}) => {
  await openDashboard(page, "Points");
  await zoomTo(page, "1×");
  await select(page, "polygon");
  const { x, y } = middleOf(await frameOf(page, "polygon"));
  for (const at of [
    { x, y },
    { x: x - 6, y: y - 6 },
    { x, y: y - 6 },
  ]) {
    await tap(page, at, 2);
    await expect(page.locator("[data-point-handle]")).toHaveCount(4);
    await expect(button(page, "Undo")).toBeDisabled();
  }
});

test("a finger on the plus of a polygon still adds a point", async ({
  page,
}) => {
  await openDashboard(page, "Points");
  await zoomTo(page, "3×");
  await select(page, "polygon");
  const plus = await page.locator("[data-edge-add='0']").boundingBox();
  if (!plus) throw new Error("The plus is not visible");

  await tap(page, middleOf(plus));

  await expect(page.locator("[data-point-handle]")).toHaveCount(5);
});

test("the squares of a hidden element are in the middle of its thinner line", async ({
  page,
}) => {
  await openDashboard(page, "Free");
  await zoomTo(page, "1×");
  await row(page, "box").hover();
  await button(page, "Hide Box").click();
  await select(page, "box");
  const frame = await frameOf(page, "box");
  const square = await outline(page, "box")
    .locator('[data-resize-handle="s"]')
    .boundingBox();

  expect((square?.y ?? 0) - frame.y - frame.height).toBeCloseTo(0, 1);
});

test("the size stands clear of the squares of a small element", async ({
  page,
}) => {
  await openDashboard(page, "Free");
  await zoomTo(page, "1×");
  for (const id of ["box", "lying-1px", "icon"]) {
    await select(page, id);
    const square = await outline(page, id)
      .locator('[data-resize-handle="s"]')
      .boundingBox();
    const size = await outline(page, id)
      .locator(".selection-size")
      .boundingBox();
    if (!square || !size) throw new Error("They are not visible");
    expect(size.y, id).toBeGreaterThan(square.y + square.height);
  }
});

test("a turned element has no handles and is moved", async ({ page }) => {
  await openDashboard(page, "Turned");
  await zoomTo(page, "0.5×");
  await select(page, "turned");
  await expect(page.locator("[data-resize-handle]")).toHaveCount(0);
  await drag(page, middleOf(await frameOf(page, "turned")), 40, 0);
  const [moved] = await items(page);
  expect(moved.kind === "primitive" && moved.primitive.x).toBeGreaterThan(60);
});

test("a hidden element is moved, a locked one is not", async ({ page }) => {
  await openDashboard(page, "Free");
  await zoomTo(page, "0.5×");
  await row(page, "text").hover();
  await button(page, "Hide Text").click();
  await select(page, "text");
  const hidden = await frameOf(page, "text");
  await drag(page, middleOf(hidden), 40, 0);
  expect((await frameOf(page, "text")).x - hidden.x).toBeGreaterThan(25);

  await row(page, "icon").hover();
  await button(page, "Lock Icon").click();
  await select(page, "icon");
  const locked = await frameOf(page, "icon");
  await drag(page, middleOf(locked), 40, 0);
  expect((await frameOf(page, "icon")).x).toBeCloseTo(locked.x, 0);
});

test("the lock and the light line around the frame keep their size on screen", async ({
  page,
}) => {
  await openDashboard(page, "Free");
  await row(page, "large").hover();
  await button(page, "Lock Large").click();
  await select(page, "large");
  const badge = outline(page, "large").locator(".lock-badge");
  const lineOf = (id: string, zoom: number) =>
    outline(page, id).evaluate(
      (one, scale) =>
        Number(/ (\d*\.?\d+)px$/.exec(getComputedStyle(one).boxShadow)?.[1]) *
        scale,
      zoom
    );
  for (const [name, zoom] of [
    ["0.5×", 0.5],
    ["3×", 3],
  ] as const) {
    await zoomTo(page, name);
    const box = await badge.boundingBox();
    expect(box?.width).toBeCloseTo(15, 1);
    expect(box?.height).toBeCloseTo(15, 1);
    expect(await lineOf("large", zoom)).toBeCloseTo(1, 1);
  }
});
