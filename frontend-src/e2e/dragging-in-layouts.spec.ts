import { parse } from "yaml";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  callCount,
  exportAs,
  finishCommands,
  libraryItem,
  onCommand,
  openDashboard,
  openGallery,
} from "./helpers";
import type { ContainerItem, Dashboard, StudioItem } from "../src/types";

/**
 * Dragging elements on the canvas into, out of and within containers that arrange them. The
 * dashboard stays as it is until the drop; a marker shows the place the element will get.
 */

const FREE = "opendisplay_studio/free_container";
const PREVIEW = "opendisplay_studio/compose_preview";
const LATE = "The picture is still being drawn. Try again in a moment.";
const FAILED =
  "Nobody knows where the elements are until the picture can be drawn again.";
const DISPLAY = { width: 400, height: 300 };

const outline = (page: Page, id: string): Locator =>
  page.locator(`.selection[data-item-id="${id}"]`);
const row = (page: Page, id: string): Locator =>
  page.locator(`.layer-row[data-item-id="${id}"]`);
const button = (page: Page, name: string): Locator =>
  page.getByRole("button", { name, exact: true });
const marker = (page: Page): Locator => page.locator(".insertion-marker");
const ghost = (page: Page): Locator => page.locator(".drag-ghost");
const status = (page: Page): Locator => page.locator("ods-canvas .only-spoken");

/** Where something is on the display: left, top, width and height. */
const placeOf = (element: Locator): Promise<number[]> =>
  element.evaluate((one, { width, height }) => {
    const canvas = one.closest(".canvas")?.getBoundingClientRect();
    if (!canvas) throw new Error("It is not on the canvas");
    const box = one.getBoundingClientRect();
    const across = width / canvas.width;
    const down = height / canvas.height;
    return [
      (box.x - canvas.x) * across,
      (box.y - canvas.y) * down,
      box.width * across,
      box.height * down,
    ].map(Math.round);
  }, DISPLAY);

const items = async (page: Page): Promise<StudioItem[]> =>
  parse((await exportAs(page, "YAML")).text).dashboard.items;
const childrenOf = async (page: Page, id: string): Promise<StudioItem[]> => {
  const pending = await items(page);
  for (const item of pending) {
    if (item.kind !== "container") continue;
    if (item.id === id) return item.children;
    pending.push(...item.children);
  }
  throw new Error(`No container ${id}`);
};
const namesOf = async (page: Page, id: string): Promise<string[]> =>
  (await childrenOf(page, id)).map((item) => item.name);

/** Moves the pointer to a point of the display. */
const pointAt = async (page: Page, x: number, y: number): Promise<void> => {
  const canvas = await page.locator(".canvas").boundingBox();
  if (!canvas) throw new Error("The canvas is not visible");
  await page.mouse.move(
    canvas.x + (x / DISPLAY.width) * canvas.width,
    canvas.y + (y / DISPLAY.height) * canvas.height,
    { steps: 4 }
  );
};

/** Takes an element in its middle and holds it over a point of the display. */
const holdAt = async (
  page: Page,
  id: string,
  x: number,
  y: number
): Promise<void> => {
  const [left, top, width, height] = await placeOf(outline(page, id));
  await pointAt(page, left + width / 2, top + height / 2);
  await page.mouse.down();
  await pointAt(page, x, y);
};

const dragTo = async (
  page: Page,
  id: string,
  x: number,
  y: number
): Promise<void> => {
  await holdAt(page, id, x, y);
  await page.mouse.up();
  await expect(ghost(page)).toHaveCount(0);
  await expect(marker(page)).toHaveCount(0);
};

const expectNothingChanged = async (page: Page): Promise<void> => {
  await expect(button(page, "Undo")).toBeDisabled();
  await expect(button(page, "Save")).toBeDisabled();
};

const inklet = (
  id: string,
  name: string,
  layoutRules?: StudioItem["layoutRules"]
): StudioItem => ({
  id,
  name,
  kind: "widget",
  locked: false,
  hidden: false,
  layoutRules,
  widget: {
    type: "section-title",
    version: "1.0.0",
    sources: {},
    options: { text: name },
    fallbackSize: { width: 280, height: 48 },
  },
  layout: { padding: 0 },
  frame: { x: 0, y: 0, width: 80, height: 24 },
});

const text = (id: string, name: string, rotation = 0): StudioItem => ({
  id,
  name,
  kind: "primitive",
  locked: false,
  hidden: false,
  primitive: { type: "text", value: name, x: 5, y: 5, size: 20, rotation },
});

const container = (
  id: string,
  name: string,
  y: number,
  layoutRules: ContainerItem["layoutRules"],
  children: StudioItem[] = [],
  overrides: Partial<ContainerItem> = {}
): ContainerItem => ({
  id,
  name,
  kind: "container",
  locked: false,
  hidden: false,
  x: 40,
  y,
  width: 300,
  height: 60,
  grouped: false,
  background: null,
  children,
  layoutRules,
  ...overrides,
});

const four = (): StudioItem[] =>
  ["One", "Two", "Three", "Four"].map((name) =>
    inklet(name.toLowerCase(), name, { w: 60, h: 20 })
  );

const board = (
  name: string,
  content: StudioItem[],
  display: Partial<Dashboard["display"]> = {}
): Dashboard => ({
  id: name.toLowerCase().replaceAll(" ", "-"),
  schemaVersion: 1,
  name,
  mode: "advanced",
  status: "draft",
  language: "en",
  display: {
    ...DISPLAY,
    profileId: null,
    palette: "bw",
    background: "white",
    padding: 0,
    snapSize: 5,
    rotation: 0,
    deviceId: null,
    mediaAsDesigned: false,
    ...display,
  },
  items: content,
  createdAt: "2026-09-18T10:00:00+00:00",
  updatedAt: "2026-09-18T10:00:00+00:00",
});

/** Each layout with where "One" has to be let go to become the third, and its marker then. */
const LAYOUTS: Array<{
  name: string;
  rules: ContainerItem["layoutRules"];
  drop: [number, number];
  marked: [number, number, "vertical" | "horizontal"];
}> = [
  {
    name: "Row",
    rules: { display: "flex", gap: 10 },
    drop: [240, 70],
    marked: [245, 40, "vertical"],
  },
  {
    name: "Column",
    rules: { display: "flex", direction: "column" },
    drop: [100, 98],
    marked: [40, 100, "horizontal"],
  },
  {
    name: "Grid",
    rules: { display: "grid", columns: 2 },
    drop: [180, 90],
    marked: [190, 70, "vertical"],
  },
  {
    name: "Masonry",
    rules: { display: "masonry", columns: 2 },
    drop: [100, 98],
    marked: [40, 100, "horizontal"],
  },
];

/**
 * A row from 40 to 340 with "Clock" up to 100, "Date" from 110 to 260 and "Label" from 270;
 * a Grid below it with one cell, and an absolute container below that.
 */
const mixed = board("Mixed", [
  container("plain", "Plain", 220, undefined),
  container("grid", "Grid", 140, { display: "grid", columns: 2 }, [
    inklet("cell", "Cell"),
  ]),
  container("row", "Row", 40, { display: "flex", gap: 10 }, [
    inklet("clock", "Clock", { w: 60 }),
    inklet("date", "Date", { w: 50, grow: 2 }),
    { ...text("label", "Label"), layoutRules: { w: 70 } },
  ]),
  text("turned", "Turned", 90),
]);

/** A row with a column, an absolute container and an empty row in it. */
const nested = board("Nested", [
  container(
    "outer",
    "Outer",
    40,
    { display: "flex" },
    [
      container(
        "column",
        "Column",
        0,
        { display: "flex", direction: "column", w: 100 },
        [inklet("upper", "Upper", { h: 40 }), inklet("lower", "Lower")]
      ),
      {
        ...container("fixed", "Fixed", 0, undefined, [
          { ...inklet("deep", "Deep"), layoutRules: undefined },
        ]),
        layoutRules: { w: 100 },
      },
      container("empty", "Empty", 0, { display: "flex", w: 100 }),
    ],
    { height: 200 }
  ),
]);

/** An element that is only sometimes there, by a template that is not one expression. */
const templates = board("Templates", [
  container("plain", "Plain", 220, undefined),
  {
    ...text("sometimes", "Sometimes"),
    expressions: { visible: "{% if true %}true{% endif %}" },
  },
]);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    (dashboards) => {
      window.__ODS_PROMO__ = { dashboards };
    },
    [
      ...LAYOUTS.map(({ name, rules }) =>
        board(name, [container("box", "Box", 40, rules, four())])
      ),
      mixed,
      nested,
      templates,
    ]
  );
  await openGallery(page);
});

for (const { name, rules, drop, marked } of LAYOUTS) {
  test(`an element of a ${name} goes where the marker is, in one step`, async ({
    page,
  }) => {
    expect(rules).toBeDefined();
    await openDashboard(page, name);
    const before = await placeOf(outline(page, "one"));
    const picture = page.getByAltText("Authoritative rendered display preview");
    const source = await picture.getAttribute("src");
    const pictures = await callCount(page, PREVIEW);

    await holdAt(page, "one", ...drop);
    await expect(ghost(page)).toHaveCount(1);
    const [x, y, side] = marked;
    await expect(marker(page)).toHaveClass(new RegExp(side));
    const [left, top, width, height] = await placeOf(marker(page));
    // The line is as long as the place, and on the edge of the element beside it.
    const isUpright = side === "vertical";
    const position = isUpright ? left + width / 2 : top + height / 2;
    expect(Math.abs(position - (isUpright ? x : y))).toBeLessThanOrEqual(1);
    expect(Math.abs((isUpright ? top : left) - (isUpright ? y : x))).toBe(0);

    // Nothing else moves, and nobody asks for a picture.
    expect(await placeOf(outline(page, "one"))).toEqual(before);
    expect(await picture.getAttribute("src")).toBe(source);
    expect(await callCount(page, PREVIEW)).toBe(pictures);
    await expectNothingChanged(page);

    await page.mouse.up();
    await expect(marker(page)).toHaveCount(0);
    await expect(ghost(page)).toHaveCount(0);
    await expect(status(page)).toHaveText("One: 3 of 4");
    await expect.poll(() => callCount(page, PREVIEW)).toBe(pictures + 1);
    expect(await namesOf(page, "box")).toEqual(["Two", "Three", "One", "Four"]);
    await button(page, "Undo").click();
    expect(await namesOf(page, "box")).toEqual(["One", "Two", "Three", "Four"]);
    await expect(button(page, "Undo")).toBeDisabled();
  });
}

test("an element that is let go in its own place stays there", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await holdAt(page, "date", 150, 60);
  await expect(ghost(page)).toHaveCount(1);
  await expect(marker(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(ghost(page)).toHaveCount(0);
  await expectNothingChanged(page);
  await expect(row(page, "date")).toHaveClass(/active/);
});

test("an element goes to another layout, and keeps its size", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await holdAt(page, "clock", 200, 170);
  await expect(outline(page, "grid")).toHaveClass(/drop-target/);
  await expect(marker(page)).toHaveClass(/vertical/);
  await page.mouse.up();
  await expect(status(page)).toHaveText("Clock: 2 of 2");
  expect(await namesOf(page, "row")).toEqual(["Date", "Label"]);
  const [cell, clock] = await childrenOf(page, "grid");
  expect(cell.name).toBe("Cell");
  expect(clock.layoutRules).toEqual({ w: 60 });
  // The backend draws it exactly where the marker was.
  await expect
    .poll(() => placeOf(outline(page, "clock")))
    .toEqual([190, 140, 150, 60]);
});

test("an element taken out of a layout stays where it was let go", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  const [left, top, width, height] = await placeOf(outline(page, "clock"));
  await dragTo(page, "clock", left + width / 2 + 40, 115);
  await expect(row(page, "clock")).toHaveAttribute("data-depth", "0");
  const moved = [left + 40, 115 - height / 2, width, height];
  expect(await placeOf(outline(page, "clock"))).toEqual(moved);
  const [, , , clock] = await items(page);
  expect(clock).toMatchObject({ name: "Clock" });
  expect(clock).not.toHaveProperty("layoutRules");
  await expect(status(page)).toHaveText("Clock: 2 of 5");

  await button(page, "Undo").click();
  await expect(button(page, "Undo")).toBeDisabled();
  expect(await namesOf(page, "row")).toEqual(["Clock", "Date", "Label"]);
  // An absolute container takes it at the same place, once the picture shows it in the row.
  await expect
    .poll(() => placeOf(outline(page, "clock")))
    .toEqual([left, top, width, height]);
  await dragTo(page, "clock", 150, 250);
  await expect.poll(() => namesOf(page, "plain")).toEqual(["Clock"]);
  expect(await placeOf(outline(page, "clock"))).toEqual([120, 220, 60, 60]);
});

test("an ordinary element moves live, and goes into a layout with its size", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await dragTo(page, "label", 200, 20);
  await expect(row(page, "label")).toHaveAttribute("data-depth", "0");
  // On its own it is as large as its text.
  await expect
    .poll(async () => (await placeOf(outline(page, "label")))[2])
    .toBeLessThan(70);
  const before = await placeOf(outline(page, "label"));

  await holdAt(page, "label", 45, 70);
  await expect(marker(page)).toHaveClass(/vertical/);
  await expect(ghost(page)).toHaveCount(0);
  expect(await placeOf(outline(page, "label"))).not.toEqual(before);
  await page.mouse.up();
  await expect(status(page)).toHaveText("Label: 1 of 3");
  expect(await namesOf(page, "row")).toEqual(["Label", "Clock", "Date"]);

  // One step takes it back to where the drag began.
  await button(page, "Undo").click();
  await expect(row(page, "label")).toHaveAttribute("data-depth", "0");
  await expect.poll(() => placeOf(outline(page, "label"))).toEqual(before);
});

test("an element that a layout cannot arrange goes back and is named", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  const before = await placeOf(outline(page, "turned"));
  await holdAt(page, "turned", 105, 70);
  await expect(marker(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(
    page.getByText("Turned cannot be in a row. It is rotated. Group it first.")
  ).toBeVisible();
  expect(await placeOf(outline(page, "turned"))).toEqual(before);
  await expectNothingChanged(page);
});

test("an element with a template that no container can have stays out of all of them", async ({
  page,
}) => {
  await openDashboard(page, "Templates");
  const refusal = page.getByText(
    "Sometimes cannot be in a container. Its visibility is not a single expression."
  );
  const isUnchanged = async (): Promise<void> => {
    await expect(refusal).toBeVisible();
    await expect(row(page, "sometimes")).toHaveAttribute("data-depth", "0");
    await expectNothingChanged(page);
    await page.getByRole("button", { name: "Dismiss alert" }).click();
    await expect(refusal).toHaveCount(0);
  };
  const before = await placeOf(outline(page, "sometimes"));
  await dragTo(page, "sometimes", 200, 250);
  expect(await placeOf(outline(page, "sometimes"))).toEqual(before);
  await isUnchanged();

  await row(page, "sometimes").dragTo(row(page, "plain"));
  await isUnchanged();

  await outline(page, "sometimes").click();
  await page.keyboard.press("Control+g");
  await isUnchanged();

  await page.keyboard.press("Control+c");
  await row(page, "plain").click();
  await page.keyboard.press("Control+v");
  await isUnchanged();

  // At the top level the template is allowed, also for a copy.
  await outline(page, "sometimes").click();
  await page.keyboard.press("Control+d");
  await expect(button(page, "Undo")).toBeEnabled();
  await button(page, "Save").click();
  await expect(button(page, "Save")).toBeDisabled();
});

test("settings that only YAML can write are given up on purpose", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  const before = await placeOf(outline(page, "date"));
  const dialog = page.locator("ods-confirm-dialog");
  await dragTo(page, "date", 200, 250);
  await expect(dialog.getByRole("listitem")).toHaveText(["Date: Grow 2"]);
  // It is still in its old place, and stays there.
  expect(await placeOf(outline(page, "date"))).toEqual(before);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expectNothingChanged(page);
  expect(await callCount(page, FREE)).toBe(0);
  await dragTo(page, "date", 200, 170);
  await dialog.getByRole("button", { name: "Move", exact: true }).click();
  const [, date] = await childrenOf(page, "grid");
  expect(date).toMatchObject({ name: "Date", layoutRules: { w: 50 } });
});

for (const [way, stop] of [
  ["Escape", (page: Page) => page.keyboard.press("Escape")],
  [
    "a lost pointer",
    (page: Page) =>
      page.evaluate(() =>
        window.dispatchEvent(new PointerEvent("pointercancel"))
      ),
  ],
  ["undo", (page: Page) => page.keyboard.press("Control+z")],
] as const) {
  test(`${way} ends a drag, and the history stays as it was`, async ({
    page,
  }) => {
    await openDashboard(page, "Mixed");
    await row(page, "turned").hover();
    await button(page, "Hide Turned").click();
    await outline(page, "clock").click();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Control+z");
    for (const id of ["clock", "plain"]) {
      const before = await placeOf(outline(page, id));
      await holdAt(page, id, 262, 70);
      await expect(marker(page)).toHaveCount(1);
      await stop(page);
      await expect(marker(page)).toHaveCount(0);
      await expect(ghost(page)).toHaveCount(0);
      expect(await placeOf(outline(page, id))).toEqual(before);
      await pointAt(page, 200, 170);
      await expect(marker(page)).toHaveCount(0);
      await page.mouse.up();
      expect(await placeOf(outline(page, id))).toEqual(before);
      await expect(button(page, "Undo")).toBeEnabled();
      await expect(button(page, "Redo")).toBeEnabled();
    }
    await button(page, "Redo").click();
    expect(await namesOf(page, "row")).toEqual(["Date", "Clock", "Label"]);
    await button(page, "Undo").click();
    await button(page, "Undo").click();
    await expect(button(page, "Undo")).toBeDisabled();
  });
}

test("a change that arrives during a drag ends it", async ({ page }) => {
  await openDashboard(page, "Mixed");
  await holdAt(page, "clock", 262, 70);
  await expect(marker(page)).toHaveCount(1);
  await button(page, "Hide Label").dispatchEvent("click");
  await expect(ghost(page)).toHaveCount(0);
  await expect(marker(page)).toHaveCount(0);
  await page.mouse.up();
  expect(await namesOf(page, "row")).toEqual(["Clock", "Date", "Label"]);
  await button(page, "Undo").click();
  await expect(button(page, "Undo")).toBeDisabled();
});

test("another dashboard gets nothing of a drag", async ({ page }) => {
  await openDashboard(page, "Mixed");
  await holdAt(page, "clock", 262, 70);
  await expect(ghost(page)).toHaveCount(1);
  await button(page, "Dashboards").dispatchEvent("click");
  await expect(page.locator("ods-canvas")).toHaveCount(0);
  await page.mouse.up();
  await openDashboard(page, "Row");
  await expect(ghost(page)).toHaveCount(0);
  await expectNothingChanged(page);
});

for (const id of ["clock", "plain"]) {
  test(`${id} gets its marker when the picture arrives during the drag`, async ({
    page,
  }) => {
    await openDashboard(page, "Mixed");
    await onCommand(page, PREVIEW, "wait");
    await row(page, "date").hover();
    await button(page, "Hide Date").click();
    // What is known are the frames from before, so nobody knows the places now.
    await holdAt(page, id, 262, 70);
    await expect(marker(page)).toHaveCount(0);
    await expect(async () => {
      await finishCommands(page, PREVIEW);
      await expect(marker(page)).toHaveCount(1, { timeout: 100 });
    }).toPass();
    await page.mouse.up();
    await expect(row(page, id)).toHaveAttribute("data-depth", "1");
    await expect(page.getByText(LATE)).toHaveCount(0);
  });
}

test("a drop says that the picture is late, and works once it is there", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await onCommand(page, PREVIEW, "wait");
  await dragTo(page, "clock", 262, 70);
  await expect(status(page)).toHaveText("Clock: 2 of 3");
  const order = ["Date", "Clock", "Label"];
  // Out of the layout, within it, and into it from another one or the top level.
  for (const [id, x, y] of [
    ["date", 200, 20],
    ["date", 330, 70],
    ["cell", 50, 70],
    ["plain", 50, 70],
  ] as const) {
    const before = await placeOf(outline(page, id));
    await dragTo(page, id, x, y);
    await expect(page.getByText(LATE)).toBeVisible();
    expect(await placeOf(outline(page, id))).toEqual(before);
    expect(await namesOf(page, "row")).toEqual(order);
    await page.getByRole("button", { name: "Dismiss alert" }).click();
  }
  await expect(async () => {
    await finishCommands(page, PREVIEW);
    await holdAt(page, "cell", 45, 70);
    await expect(marker(page)).toHaveCount(1, { timeout: 100 });
  }).toPass();
  await page.mouse.up();
  await expect.poll(() => namesOf(page, "row")).toEqual(["Cell", ...order]);
});

test("a drop says that nobody knows the place without a picture", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await onCommand(page, PREVIEW, "drop");
  await dragTo(page, "clock", 262, 70);
  await expect(page.getByText("Connection lost")).toBeVisible();
  await dragTo(page, "date", 200, 20);
  await expect(page.getByText(FAILED)).toBeVisible();
  await expect(page.getByText(LATE)).toHaveCount(0);
  await expect(row(page, "date")).toHaveAttribute("data-depth", "1");
  // The drop asks for the picture again, and with it the next one works.
  await expect(page.getByText("Connection lost")).toHaveCount(0);
  await holdAt(page, "label", 45, 70);
  await expect(marker(page)).toHaveCount(1);
  await page.mouse.up();
  await expect
    .poll(() => namesOf(page, "row"))
    .toEqual(["Label", "Date", "Clock"]);
});

test("the second of two quick drags is not lost without a word", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await dragTo(page, "clock", 262, 70);
  await dragTo(page, "label", 200, 20);
  const isOut = (await row(page, "label").getAttribute("data-depth")) === "0";
  // The picture can be there already. Only one of the two may be true.
  await expect(page.getByText(LATE)).toHaveCount(isOut ? 0 : 1);
});

test("a late answer is not used for a dashboard that has changed", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await onCommand(page, FREE, "wait");
  await dragTo(page, "clock", 200, 250);
  await outline(page, "clock").click();
  await page.keyboard.press("ArrowRight");
  await finishCommands(page, FREE);
  await expect.poll(() => callCount(page, FREE)).toBe(1);
  expect(await namesOf(page, "row")).toEqual(["Date", "Clock", "Label"]);
  expect(await namesOf(page, "plain")).toEqual([]);

  await onCommand(page, FREE, "drop");
  await expect
    .poll(async () => (await placeOf(outline(page, "clock")))[0])
    .toBe(200);
  await dragTo(page, "clock", 200, 250);
  await expect(page.getByText("The element could not be moved")).toBeVisible();
  expect(await namesOf(page, "row")).toEqual(["Date", "Clock", "Label"]);
});

test("elements go into and out of nested containers", async ({ page }) => {
  await openDashboard(page, "Nested");
  // The empty row marks its beginning.
  await holdAt(page, "upper", 290, 140);
  await expect(outline(page, "empty")).toHaveClass(/drop-target/);
  const [left] = await placeOf(marker(page));
  expect(Math.abs(left - 240)).toBeLessThanOrEqual(3);
  await page.mouse.up();
  await expect.poll(() => namesOf(page, "empty")).toEqual(["Upper"]);
  expect(await namesOf(page, "column")).toEqual(["Lower"]);

  // Beside the nested containers is a place in the row around them.
  await expect
    .poll(() => placeOf(outline(page, "upper")))
    .toEqual([240, 40, 80, 200]);
  await dragTo(page, "lower", 141, 100);
  await expect
    .poll(() => namesOf(page, "outer"))
    .toEqual(["Column", "Lower", "Fixed", "Empty"]);
});

test("containers in a row trade places", async ({ page }) => {
  await openDashboard(page, "Nested");
  await holdAt(page, "empty", 142, 200);
  await expect(marker(page)).toHaveClass(/vertical/);
  await page.mouse.up();
  await expect
    .poll(() => namesOf(page, "outer"))
    .toEqual(["Column", "Empty", "Fixed"]);
});

test("an element is moved in an absolute container that a layout has placed", async ({
  page,
}) => {
  await openDashboard(page, "Nested");
  const [left, top, ...size] = await placeOf(outline(page, "deep"));
  await dragTo(page, "deep", left + 45, top + 120);
  const there = [left + 45 - size[0] / 2, top + 120 - size[1] / 2, ...size];
  await expect.poll(() => placeOf(outline(page, "deep"))).toEqual(there);
  await expect(row(page, "deep")).toHaveAttribute("data-depth", "2");
  await button(page, "Undo").click();
  await expect(button(page, "Undo")).toBeDisabled();
  // And out of it, to the top level.
  await expect
    .poll(() => placeOf(outline(page, "deep")))
    .toEqual([left, top, ...size]);
  await dragTo(page, "deep", 200, 270);
  await expect(row(page, "deep")).toHaveAttribute("data-depth", "0");
  expect(await placeOf(outline(page, "deep"))).toEqual([
    200 - size[0] / 2,
    270 - size[1] / 2,
    ...size,
  ]);
});

test("a layout moves with everything in it, and is no less exact then", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  const before = await placeOf(outline(page, "clock"));
  await onCommand(page, PREVIEW, "wait");
  const middle = { x: 265, y: 70 };
  // Between two elements, only the row itself is under the pointer.
  await pointAt(page, middle.x, middle.y);
  await page.mouse.down();
  await pointAt(page, middle.x + 40, middle.y + 40);
  const [left, top, ...size] = await placeOf(outline(page, "clock"));
  expect([left - before[0], top - before[1]]).toEqual([40, 40]);
  expect(size).toEqual(before.slice(2));
  await page.mouse.up();
  await expect(button(page, "Undo")).toBeEnabled();
  // Before the new picture is there, its elements are found where they are.
  await holdAt(page, "clock", 302, 110);
  await expect(marker(page)).toHaveCount(1);
  await page.mouse.up();
  await expect(status(page)).toHaveText("Clock: 2 of 3");
});

test("locked and several selected elements are not dragged", async ({
  page,
}) => {
  await openDashboard(page, "Row");
  await row(page, "two").hover();
  await button(page, "Lock Two").click();
  await holdAt(page, "two", 40, 70);
  await expect(ghost(page)).toHaveCount(0);
  await page.mouse.up();
  await outline(page, "three").click();
  await outline(page, "four").click({ modifiers: ["Shift"] });
  await holdAt(page, "three", 40, 70);
  await expect(ghost(page)).toHaveCount(0);
  await expect(marker(page)).toHaveCount(0);
  await page.mouse.up();
  expect(await namesOf(page, "box")).toEqual(["One", "Two", "Three", "Four"]);
});

test("a locked layout takes nothing, but its elements change their order", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await row(page, "row").hover();
  await button(page, "Lock Row").click();
  await dragTo(page, "cell", 262, 70);
  await expect(row(page, "cell")).toHaveAttribute("data-depth", "0");
  await holdAt(page, "clock", 262, 90);
  await expect(marker(page)).toHaveCount(1);
  await page.mouse.up();
  await expect
    .poll(() => namesOf(page, "row"))
    .toEqual(["Date", "Clock", "Label"]);
});

test("a new element of the library goes where the marker is", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await libraryItem(page, "Section title").scrollIntoViewIfNeeded();
  const tile = await libraryItem(page, "Section title").boundingBox();
  if (!tile) throw new Error("The tile is not visible");
  const holdTile = async (x: number, y: number): Promise<void> => {
    await page.mouse.move(tile.x + 20, tile.y + 20);
    await page.mouse.down();
    await pointAt(page, x, y);
  };
  await holdTile(105, 70);
  await expect(marker(page)).toHaveClass(/vertical/);
  await expect(outline(page, "row")).toHaveClass(/drop-target/);
  await expectNothingChanged(page);
  await page.keyboard.press("Escape");
  await expect(marker(page)).toHaveCount(0);
  await page.mouse.up();
  await expectNothingChanged(page);

  await holdTile(105, 70);
  await expect(marker(page)).toHaveCount(1);
  await page.mouse.up();
  await expect(marker(page)).toHaveCount(0);
  await expect.poll(async () => (await childrenOf(page, "row")).length).toBe(4);
  const names = await namesOf(page, "row");
  expect([names[0], ...names.slice(2)]).toEqual(["Clock", "Date", "Label"]);
  await expect(row(page, "clock")).not.toHaveClass(/active/);
  await button(page, "Undo").click();
  await expect(button(page, "Undo")).toBeDisabled();
});

test("a new element goes to the end while the picture is late, and that is said", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await onCommand(page, PREVIEW, "wait");
  await dragTo(page, "clock", 262, 70);
  await expect(status(page)).toHaveText("Clock: 2 of 3");
  const tile = libraryItem(page, "Section title");
  await tile.scrollIntoViewIfNeeded();
  await tile.hover();
  await page.mouse.down();
  await pointAt(page, 105, 70);
  await expect(marker(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(status(page)).toHaveText(/: 4 of 4$/);
  const names = await namesOf(page, "row");
  expect(names.slice(0, 3)).toEqual(["Date", "Clock", "Label"]);
  await expect(status(page)).toHaveText(`${names[3]}: 4 of 4`);
});

test("the marker is as easy to see however small the display is shown", async ({
  page,
}) => {
  await openDashboard(page, "Row");
  await holdAt(page, "one", 240, 70);
  const large = await marker(page).boundingBox();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  for (let press = 0; press < 3; press += 1) {
    await button(page, "Zoom out").click();
  }
  await holdAt(page, "one", 240, 70);
  const small = await marker(page).boundingBox();
  expect(small?.width).toBeCloseTo(large?.width ?? 0, 0);
  expect(small?.height).toBeLessThan(large?.height ?? 0);
  await page.mouse.up();
  await expect(status(page)).toHaveText("One: 3 of 4");
});

test("an element that is let go over a panel stays where it was", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  const [left, top, width, height] = await placeOf(outline(page, "clock"));
  await pointAt(page, left + width / 2, top + height / 2);
  await page.mouse.down();
  const panel = await libraryItem(page, "Text").boundingBox();
  if (!panel) throw new Error("The panel is not visible");
  await page.mouse.move(panel.x + 10, panel.y + 10, { steps: 4 });
  await expect(ghost(page)).toHaveCount(1);
  await expect(marker(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(ghost(page)).toHaveCount(0);
  await expectNothingChanged(page);
});
