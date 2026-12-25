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
 * The order of the elements in a container that arranges them, changed with the tree, the
 * keyboard, the commands and the library. The backend decides where they go.
 */

const FREE = "opendisplay_studio/free_container";
const PREVIEW = "opendisplay_studio/compose_preview";
/** Longer than the time in which presses of a key are one undo step. */
const AFTER_BURST = 400;

const outline = (page: Page, id: string): Locator =>
  page.locator(`.selection[data-item-id="${id}"]`);
const row = (page: Page, id: string): Locator =>
  page.locator(`.layer-row[data-item-id="${id}"]`);
const button = (page: Page, name: string): Locator =>
  page.getByRole("button", { name, exact: true });
const status = (page: Page): Locator => page.locator("ods-canvas .only-spoken");

/** The rows of the tree from top to bottom. */
const rows = (page: Page): Promise<Array<string | null>> =>
  page
    .locator(".layer-row")
    .evaluateAll((all) => all.map((one) => one.getAttribute("data-item-id")));

const storedItems = async (page: Page): Promise<StudioItem[]> =>
  parse((await exportAs(page, "YAML")).text).dashboard.items;
const childrenOf = async (page: Page, id: string): Promise<StudioItem[]> => {
  const found = (await storedItems(page)).find((item) => item.id === id);
  if (found?.kind !== "container") throw new Error(`No container ${id}`);
  return found.children;
};
const namesOf = async (page: Page, id: string): Promise<string[]> =>
  (await childrenOf(page, id)).map((item) => item.name);

const frameOf = (page: Page, id: string): Promise<number[]> =>
  outline(page, id).evaluate(({ style }: HTMLElement) =>
    [
      [style.left, 400],
      [style.top, 300],
      [style.width, 400],
      [style.height, 300],
    ].map(([part, whole]) =>
      Math.round((Number.parseFloat(String(part)) / 100) * Number(whole))
    )
  );

const notPasted = (page: Page): Locator =>
  page.getByText("The elements could not be pasted");
const looksDifferent = (page: Page, name: string): Locator =>
  page.getByText(`These elements can look different now: ${name}`);

/**
 * The picture of a change is asked for a moment later. A message has to outlast that. It need not
 * be the last picture: a paste asks for one of the dashboard that the elements were taken from.
 */
const pictureIsAskedFor = async (page: Page): Promise<void> => {
  const items = await storedItems(page);
  await expect
    .poll(() =>
      page.evaluate(
        (type) =>
          window.__ODS_E2E__
            .calls()
            .filter((call) => call.type === type)
            .map(({ dashboard }) => (dashboard as Dashboard).items),
        PREVIEW
      )
    )
    .toContainEqual(items);
};

/** Presses a key several times at once, however slow the machine is. */
const pressAtOnce = (
  page: Page,
  key: string,
  times: number,
  altKey = false
): Promise<void> =>
  page.evaluate(
    ([name, count, alt]) => {
      let target = document.activeElement ?? document.body;
      while (target.shadowRoot?.activeElement) {
        target = target.shadowRoot.activeElement;
      }
      for (let press = 0; press < count; press += 1) {
        target.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: name,
            altKey: alt,
            bubbles: true,
            cancelable: true,
            composed: true,
          })
        );
      }
    },
    [key, times, altKey] as const
  );

/** Drops a row on the upper edge, the middle or the lower edge of another one. */
const dropRow = async (
  page: Page,
  id: string,
  target: Locator,
  part: "top" | "middle" | "bottom"
): Promise<void> => {
  const from = await row(page, id).locator("strong").boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error("A row is not visible");
  const share = { top: 0.1, middle: 0.5, bottom: 0.9 }[part];
  const y = to.y + to.height * share;
  await page.mouse.move(from.x + 4, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 60, y + 6);
  await page.mouse.move(to.x + 60, y, { steps: 3 });
  await page.mouse.up();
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

const container = (
  id: string,
  name: string,
  y: number,
  layoutRules: ContainerItem["layoutRules"],
  children: StudioItem[] = []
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
});

const four = (rules: StudioItem["layoutRules"]): StudioItem[] =>
  ["One", "Two", "Three", "Four"].map((name) =>
    inklet(name.toLowerCase(), name, rules)
  );

const board = (name: string, items: StudioItem[]): Dashboard => ({
  id: name.toLowerCase().replaceAll(" ", "-"),
  schemaVersion: 1,
  name,
  mode: "advanced",
  status: "draft",
  language: "en",
  display: {
    width: 400,
    height: 300,
    profileId: null,
    palette: "bw",
    background: "white",
    padding: 0,
    snapSize: 5,
    rotation: 0,
    deviceId: null,
    mediaAsDesigned: false,
  },
  items,
  createdAt: "2026-09-18T10:00:00+00:00",
  updatedAt: "2026-09-18T10:00:00+00:00",
});

const LAYOUTS: Record<string, ContainerItem["layoutRules"]> = {
  Row: { display: "flex" },
  Column: { display: "flex", direction: "column" },
  Grid: { display: "grid", columns: 2 },
  Masonry: { display: "masonry", columns: 2 },
};

const mixed = board("Mixed", [
  container("plain", "Plain", 220, undefined),
  container("grid", "Grid", 140, LAYOUTS.Grid, [inklet("cell", "Cell")]),
  container("row", "Row", 40, { display: "flex", gap: 10 }, [
    inklet("clock", "Clock", { w: 60 }),
    inklet("date", "Date", { w: 50, grow: 2 }),
    {
      id: "label",
      name: "Label",
      kind: "primitive",
      locked: false,
      hidden: false,
      layoutRules: { w: 70 },
      primitive: { type: "text", value: "Kitchen", x: 5, y: 5, size: 20 },
    },
  ]),
  {
    id: "turned",
    name: "Turned",
    kind: "primitive",
    locked: false,
    hidden: false,
    primitive: {
      type: "text",
      value: "Hall",
      x: 5,
      y: 5,
      size: 20,
      rotation: 90,
    },
  },
]);

/** A text that the row makes narrower than it is. */
const narrow = board("Narrow", [
  container("row", "Row", 40, { display: "flex" }, [
    {
      id: "label",
      name: "Label",
      kind: "primitive",
      locked: false,
      hidden: false,
      layoutRules: { w: 20 },
      primitive: { type: "text", value: "Living room", x: 5, y: 5, size: 20 },
    },
    inklet("clock", "Clock", { w: 60 }),
  ]),
]);

/** Tall enough for every row of the tree. */
test.use({ viewport: { width: 1440, height: 1300 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    (dashboards) => {
      window.__ODS_PROMO__ = { dashboards };
    },
    [
      ...Object.entries(LAYOUTS).map(([name, rules]) =>
        board(name, [
          container("box", "Box", 40, rules, four({ w: 60, h: 20 })),
        ])
      ),
      mixed,
      narrow,
    ]
  );
  await openGallery(page);
});

for (const name of Object.keys(LAYOUTS)) {
  test(`arrow keys move an element along a ${name}, a burst in one step`, async ({
    page,
  }) => {
    await openDashboard(page, name);
    expect(await rows(page)).toEqual(["box", "one", "two", "three", "four"]);
    const [first, second] = [
      await frameOf(page, "one"),
      await frameOf(page, "two"),
    ];
    await outline(page, "one").click();

    await page.keyboard.press("ArrowRight");
    await expect(status(page)).toHaveText("One: 2 of 4");
    expect(await rows(page)).toEqual(["box", "two", "one", "three", "four"]);
    await expect.poll(() => frameOf(page, "one")).toEqual(second);
    await expect.poll(() => frameOf(page, "two")).toEqual(first);
    await page.keyboard.press("ArrowUp");
    await expect(status(page)).toHaveText("One: 1 of 4");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(status(page)).toHaveText("One: 1 of 4");

    await page.waitForTimeout(AFTER_BURST);
    await pressAtOnce(page, "ArrowDown", 5);
    await expect(status(page)).toHaveText("One: 4 of 4");
    expect(await rows(page)).toEqual(["box", "two", "three", "four", "one"]);
    await button(page, "Undo").click();
    expect(await rows(page)).toEqual(["box", "one", "two", "three", "four"]);
    await button(page, "Redo").click();
    await outline(page, "one").click();
    await pressAtOnce(page, "ArrowLeft", 2);
    await expect(status(page)).toHaveText("One: 2 of 4");
    expect(await namesOf(page, "box")).toEqual(["Two", "One", "Three", "Four"]);
  });
}

test("a key that moves nothing does not swallow the undo step of the next one", async ({
  page,
}) => {
  await openDashboard(page, "Row");
  await outline(page, "one").click();
  await page.evaluate(() => {
    for (const key of ["ArrowLeft", "ArrowRight"]) {
      const init = { key, bubbles: true, cancelable: true };
      document.body.dispatchEvent(new KeyboardEvent("keydown", init));
    }
  });
  await expect(status(page)).toHaveText("One: 2 of 4");
  await button(page, "Undo").click();
  await expect
    .poll(() => rows(page))
    .toEqual(["box", "one", "two", "three", "four"]);
  await expect(button(page, "Undo")).toBeDisabled();
});

test("Alt and an arrow key move a row in the tree, and the focus stays on it", async ({
  page,
}) => {
  await openDashboard(page, "Column");
  await row(page, "two").click();
  await page.keyboard.press("Alt+ArrowDown");
  await expect(row(page, "two")).toBeFocused();
  await expect(status(page)).toHaveText("Two: 3 of 4");
  expect(await rows(page)).toEqual(["box", "one", "three", "two", "four"]);
  await page.keyboard.press("Alt+ArrowUp");
  await expect(status(page)).toHaveText("Two: 2 of 4");
  await expect(row(page, "two")).toBeFocused();

  // Without Alt the keys walk the tree, in the order that it shows.
  await page.keyboard.press("ArrowDown");
  await expect(row(page, "three")).toBeFocused();
  await row(page, "box").click();
  await page.keyboard.press("ArrowRight");
  await expect(row(page, "one")).toBeFocused();
  // The row with the focus is meant, also when another one is selected.
  await row(page, "four").focus();
  await page.keyboard.press("Alt+ArrowUp");
  await expect(row(page, "four")).toBeFocused();
  await expect(status(page)).toHaveText("Four: 3 of 4");
});

test("Alt and an arrow key also move layers, from the canvas too", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await row(page, "turned").click();
  await page.keyboard.press("Alt+ArrowDown");
  await expect(row(page, "turned")).toBeFocused();
  await expect(status(page)).toHaveText("Turned: 2 of 4");
  await outline(page, "plain").click();
  await pressAtOnce(page, "ArrowUp", 3, true);
  await expect(status(page)).toHaveText("Plain: 1 of 4");
  const order = async () => (await storedItems(page)).map(({ id }) => id);
  expect(await order()).toEqual(["grid", "turned", "row", "plain"]);
  await button(page, "Undo").click();
  expect(await order()).toEqual(["plain", "grid", "turned", "row"]);
});

test("a locked element stays in its place", async ({ page }) => {
  await openDashboard(page, "Row");
  await row(page, "two").click();
  await page.getByRole("button", { name: "Lock Two" }).click();
  const before = await rows(page);
  await page.keyboard.press("Alt+ArrowDown");
  await outline(page, "two").click();
  await page.keyboard.press("ArrowLeft");
  await dropRow(page, "two", row(page, "four"), "bottom");
  expect(await rows(page)).toEqual(before);
  await expect(status(page)).toHaveText("");
});

test("the menu names the ends of the order", async ({ page }) => {
  await openDashboard(page, "Row");
  await outline(page, "two").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Move to end" }).click();
  expect(await namesOf(page, "box")).toEqual(["One", "Three", "Four", "Two"]);
  await outline(page, "two").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Move to start" }).click();
  expect(await namesOf(page, "box")).toEqual(["Two", "One", "Three", "Four"]);
  // The elements leave the right end of the row free.
  const box = await outline(page, "box").boundingBox();
  if (!box) throw new Error("The row is not visible");
  const end = { x: box.x + box.width * 0.95, y: box.y + box.height / 2 };
  await page.mouse.click(end.x, end.y, { button: "right" });
  await expect(
    page.getByRole("menuitem", { name: "Bring to front" })
  ).toBeVisible();
});

test("rows are dropped where the line is, in either kind of container", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await dropRow(page, "clock", row(page, "label"), "bottom");
  expect(await namesOf(page, "row")).toEqual(["Date", "Label", "Clock"]);
  await dropRow(page, "clock", row(page, "cell"), "top");
  expect(await namesOf(page, "row")).toEqual(["Date", "Label"]);
  const [clock, cell] = await childrenOf(page, "grid");
  expect(clock).toMatchObject({ name: "Clock", layoutRules: { w: 60 } });
  expect(cell).toMatchObject({ name: "Cell" });
  await button(page, "Undo").click();
  await button(page, "Undo").click();
  await expect(button(page, "Undo")).toBeDisabled();
});

test("an element that a row cannot arrange is named, and nothing changes", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  const canvas = await outline(page, "clock").boundingBox();
  await dropRow(page, "turned", row(page, "clock"), "top");
  const refusal = page.getByText(
    "Turned cannot be in a row. It is rotated. Group it first."
  );
  await expect(refusal).toBeVisible();
  // It lies over the canvas and does not move it.
  expect(await outline(page, "clock").boundingBox()).toEqual(canvas);
  await expect(button(page, "Undo")).toBeDisabled();
  await row(page, "turned").click();
  await expect(refusal).toHaveCount(0);
  await page.keyboard.press("Control+c");
  await row(page, "clock").click();
  await page.keyboard.press("Control+v");
  await expect(refusal).toBeVisible();
  await page
    .getByRole("alert")
    .filter({ has: refusal })
    .getByRole("button")
    .click();
  await expect(refusal).toHaveCount(0);
  await row(page, "turned").click();
  await page.keyboard.press("Control+g");
  await dropRow(page, String((await rows(page))[0]), row(page, "clock"), "top");
  await expect(refusal).toHaveCount(0);
  expect(await namesOf(page, "row")).toHaveLength(4);
});

test("an element taken out stays where the layout had it", async ({ page }) => {
  await openDashboard(page, "Mixed");
  const before = await frameOf(page, "label");
  await dropRow(page, "label", row(page, "plain"), "middle");
  await expect(row(page, "label")).toHaveAttribute("data-depth", "1");
  await expect
    .poll(async () => (await childrenOf(page, "plain")).length)
    .toBe(1);
  const [label] = await childrenOf(page, "plain");
  expect(label).not.toHaveProperty("layoutRules");
  expect((await frameOf(page, "label")).slice(0, 2)).toEqual(
    before.slice(0, 2)
  );
  await button(page, "Undo").click();
  await expect(button(page, "Undo")).toBeDisabled();
  await expect.poll(() => frameOf(page, "label")).toEqual(before);

  const clock = await frameOf(page, "clock");
  await dropRow(page, "clock", page.locator(".root-row"), "middle");
  await expect(row(page, "clock")).toHaveAttribute("data-depth", "0");
  expect(await frameOf(page, "clock")).toEqual(clock);
  // It can be moved by hand from now on.
  await outline(page, "clock").click();
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(() => frameOf(page, "clock"))
    .toEqual([clock[0] + 1, ...clock.slice(1)]);
});

test("settings that only YAML can write are given up on purpose", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  const dialog = page.locator("ods-confirm-dialog");
  await dropRow(page, "date", row(page, "plain"), "middle");
  await expect(dialog.getByRole("listitem")).toHaveText(["Date: Grow 2"]);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(button(page, "Undo")).toBeDisabled();
  expect(await callCount(page, FREE)).toBe(0);
  await dropRow(page, "date", row(page, "grid"), "middle");
  await dialog.getByRole("button", { name: "Move", exact: true }).click();
  const [, date] = await childrenOf(page, "grid");
  expect(date.layoutRules).toEqual({ w: 50 });
});

test("an answer about an element that has changed since is ignored, and a failure is said", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await onCommand(page, FREE, "wait");
  await dropRow(page, "clock", page.locator(".root-row"), "middle");
  await row(page, "clock").click();
  await page.keyboard.press("Alt+ArrowDown");
  await finishCommands(page, FREE);
  await expect.poll(() => callCount(page, FREE)).toBe(1);
  await expect(status(page)).toHaveText("Clock: 2 of 3");
  await expect(row(page, "clock")).toHaveAttribute("data-depth", "1");

  await onCommand(page, FREE, "drop");
  await dropRow(page, "clock", page.locator(".root-row"), "middle");
  const failure = page.getByText("The element could not be moved");
  await expect(failure).toBeVisible();
  await pictureIsAskedFor(page);
  await expect(failure).toBeVisible();
  expect(await namesOf(page, "row")).toEqual(["Date", "Clock", "Label"]);
});

test("the library adds after the selected element, with one new picture", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await outline(page, "clock").click();
  await libraryItem(page, "Section title").click();
  await expect(page.locator(".layer-row.active")).toHaveCount(1);
  const [clock, title, date] = await childrenOf(page, "row");
  expect([clock.name, date.name]).toEqual(["Clock", "Date"]);
  expect(title).toMatchObject({
    kind: "widget",
    widget: { fallbackSize: { width: 280, height: 48 } },
  });
  expect(title).not.toHaveProperty("layoutRules");
  await expect(outline(page, title.id)).toBeVisible();
  await button(page, "Undo").click();
  await expect(button(page, "Undo")).toBeDisabled();

  await row(page, "row").click();
  await libraryItem(page, "Rectangle").click();
  const last = (await childrenOf(page, "row")).at(-1);
  expect(last).toMatchObject({ kind: "primitive" });
  expect(Object.keys(last?.layoutRules ?? {})).toEqual(["w", "h"]);

  await row(page, "plain").click();
  await libraryItem(page, "Circle").click();
  expect(await childrenOf(page, "plain")).toEqual([]);
});

test("copies go after the original, and keep what they ask of the layout", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await outline(page, "date").click();
  await page.keyboard.press("Control+d");
  await page.keyboard.press("Control+c");
  await outline(page, "clock").click();
  await page.keyboard.press("Control+v");
  const children = await childrenOf(page, "row");
  const rules = children.map((item) => item.layoutRules);
  const copied = { w: 50, grow: 2 };
  expect(rules).toEqual([{ w: 60 }, copied, copied, copied, { w: 70 }]);
  expect(await callCount(page, FREE)).toBe(0);
});

test("cut out and paste at the top level keeps the frame", async ({ page }) => {
  await openDashboard(page, "Mixed");
  const [x, y, width, height] = await frameOf(page, "clock");
  await outline(page, "clock").click();
  await page.keyboard.press("Control+x");
  await expect(row(page, "clock")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+v");
  const pasted = page.locator(".layer-row.active");
  await expect(pasted).toHaveAttribute("data-depth", "0");
  const id = String(await pasted.getAttribute("data-item-id"));
  // Like every paste, it is moved a little.
  expect(await frameOf(page, id)).toEqual([x + 8, y + 8, width, height]);
  expect((await storedItems(page)).at(-1)).not.toHaveProperty("layoutRules");

  await onCommand(page, FREE, "drop");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+v");
  await expect(notPasted(page)).toBeVisible();
  await pictureIsAskedFor(page);
  await expect(notPasted(page)).toBeVisible();
  // It still goes into a layout, which does not need its place.
  await row(page, "grid").click();
  await page.keyboard.press("Control+v");
  const [, clock] = await childrenOf(page, "grid");
  expect(clock).toMatchObject({ layoutRules: { w: 60 } });
});

test("a whole layout is copied and deleted like any other container", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await row(page, "row").click();
  await page.keyboard.press("Control+d");
  const items = await storedItems(page);
  expect(items).toHaveLength(5);
  expect(items[3]).toMatchObject({ x: 48, y: 48, layoutRules: { gap: 10 } });
  const before = await callCount(page, PREVIEW);
  await page.keyboard.press("Delete");
  await button(page, "Delete element").click();
  await expect.poll(() => callCount(page, PREVIEW)).toBeGreaterThan(before);
  expect(await storedItems(page)).toHaveLength(4);
});

for (const [target, kept] of [
  ["plain", undefined],
  ["grid", { w: 50 }],
] as const) {
  test(`a paste into the ${target} container asks before it loses settings from YAML`, async ({
    page,
  }) => {
    await openDashboard(page, "Mixed");
    const dialog = page.locator("ods-confirm-dialog");
    const { length } = await childrenOf(page, target);
    await outline(page, "date").click();
    await page.keyboard.press("Control+c");
    await row(page, target).click();
    await page.keyboard.press("Control+v");
    await expect(dialog.getByRole("listitem")).toHaveText(["Date: Grow 2"]);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(button(page, "Undo")).toBeDisabled();
    expect(await callCount(page, FREE)).toBe(0);

    // Cancel has kept the clipboard.
    await page.keyboard.press("Control+v");
    await dialog.getByRole("button", { name: "Paste", exact: true }).click();
    await expect
      .poll(async () => (await childrenOf(page, target)).length)
      .toBe(length + 1);
    const pasted = (await childrenOf(page, target)).at(-1);
    expect(pasted?.layoutRules).toEqual(kept);
    await button(page, "Undo").click();
    await expect(button(page, "Undo")).toBeDisabled();
  });
}

test("a paste that waits does not land after an undo, and says so", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await outline(page, "clock").click();
  await page.keyboard.press("Control+x");
  await onCommand(page, FREE, "wait");
  await page.keyboard.press("Control+v");
  await button(page, "Undo").click();
  await expect(row(page, "clock")).toHaveCount(1);
  await finishCommands(page, FREE);
  await expect(notPasted(page)).toBeVisible();
  expect(await rows(page)).toHaveLength(8);
  await expect(button(page, "Undo")).toBeDisabled();
});

test("two pastes that wait both land", async ({ page }) => {
  await openDashboard(page, "Mixed");
  await outline(page, "clock").click();
  await page.keyboard.press("Control+x");
  await onCommand(page, FREE, "wait");
  await page.keyboard.press("Control+v");
  await page.keyboard.press("Control+v");
  await finishCommands(page, FREE);
  await expect(page.locator(".layer-row")).toHaveCount(9);
  await expect(notPasted(page)).toHaveCount(0);
});

test("a paste that asks is not lost when another one lands meanwhile", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await outline(page, "clock").click();
  await page.keyboard.press("Control+c");
  await page.keyboard.press("Escape");
  await onCommand(page, FREE, "wait");
  await page.keyboard.press("Control+v");
  await outline(page, "date").click();
  await page.keyboard.press("Control+c");
  await row(page, "grid").click();
  await page.keyboard.press("Control+v");
  const dialog = page.locator("ods-confirm-dialog");
  await expect(dialog.getByRole("listitem")).toHaveText(["Date: Grow 2"]);
  await finishCommands(page, FREE);
  await expect(page.locator(".layer-row")).toHaveCount(9);
  await dialog.getByRole("button", { name: "Paste", exact: true }).click();
  await expect(page.locator(".layer-row")).toHaveCount(10);
  await expect(notPasted(page)).toHaveCount(0);
  expect(await childrenOf(page, "grid")).toHaveLength(2);
});

test("a paste that asks ends when a move lands meanwhile, and says so", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await onCommand(page, FREE, "wait");
  await dropRow(page, "clock", page.locator(".root-row"), "middle");
  await outline(page, "date").click();
  await page.keyboard.press("Control+c");
  await row(page, "grid").click();
  await page.keyboard.press("Control+v");
  const dialog = page.locator("ods-confirm-dialog");
  await expect(dialog.getByRole("listitem")).toHaveText(["Date: Grow 2"]);
  await finishCommands(page, FREE);
  await expect(row(page, "clock")).toHaveAttribute("data-depth", "0");
  await dialog.getByRole("button", { name: "Paste", exact: true }).click();
  await expect(notPasted(page)).toBeVisible();
  expect(await childrenOf(page, "grid")).toHaveLength(1);
});

test("a debug grid goes to the top level, whatever is selected", async ({
  page,
}) => {
  await openDashboard(page, "Mixed");
  await outline(page, "clock").click();
  await libraryItem(page, "Debug grid").click();
  await expect(page.locator(".layer-row.active")).toHaveAttribute(
    "data-depth",
    "0"
  );
  expect((await storedItems(page)).at(-1)).toMatchObject({
    primitive: { type: "debug_grid" },
  });
});

test("an element that can look different outside of its layout is named", async ({
  page,
}) => {
  await openDashboard(page, "Narrow");
  await outline(page, "label").click();
  await page.keyboard.press("Control+c");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+v");
  const pasted = page.locator(".layer-row.active");
  await expect(pasted).toHaveAttribute("data-depth", "0");
  const name = await pasted.locator("strong").innerText();
  await expect(looksDifferent(page, name)).toBeVisible();
  await button(page, "Undo").click();
  await expect(looksDifferent(page, name)).toHaveCount(0);

  await dropRow(page, "label", page.locator(".root-row"), "middle");
  await expect(looksDifferent(page, "Label")).toBeVisible();
  await button(page, "Undo").click();
  await expect(looksDifferent(page, "Label")).toHaveCount(0);
});

test("nothing is duplicated in a locked container", async ({ page }) => {
  await openDashboard(page, "Row");
  await row(page, "box").click();
  await page.getByRole("button", { name: "Lock Box" }).click();
  const before = await rows(page);
  await row(page, "two").click();
  await page.keyboard.press("Control+d");
  await expect(page.getByText("Box is locked.")).toBeVisible();
  expect(await rows(page)).toEqual(before);
});

test("a key after an undo is an undo step of its own", async ({ page }) => {
  await openDashboard(page, "Row");
  await outline(page, "one").click();
  // The clock stands still, so all of it is within one burst.
  await page.evaluate(() => {
    const now = Date.now();
    Date.now = () => now;
  });
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Control+z");
  await page.keyboard.press("ArrowRight");
  expect(await namesOf(page, "box")).toEqual(["Two", "One", "Three", "Four"]);
  await button(page, "Undo").click();
  expect(await namesOf(page, "box")).toEqual(["One", "Two", "Three", "Four"]);
});
