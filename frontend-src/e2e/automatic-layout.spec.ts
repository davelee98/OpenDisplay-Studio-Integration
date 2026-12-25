import { parse } from "yaml";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  finishCommands,
  callCount,
  exportAs,
  importFile,
  libraryItem,
  onCommand,
  openDashboard,
  openGallery,
} from "./helpers";
import type { ContainerItem, Dashboard, StudioItem } from "../src/types";

/**
 * The canvas over a container that arranges its children. The backend decides where they
 * are, so the outlines and the pointer follow its frames and not the stored places.
 */

const DISPLAY = { width: 400, height: 300 };
const PREVIEW = "opendisplay_studio/compose_preview";

const outline = (page: Page, id: string): Locator =>
  page.locator(`.selection[data-item-id="${id}"]`);
const row = (page: Page, id: string): Locator =>
  page.locator(`.layer-row[data-item-id="${id}"]`);

const button = (page: Page, name: string): Locator =>
  page.getByRole("button", { name, exact: true });
const commit = async (input: Locator, value: string): Promise<void> => {
  await input.fill(value);
  await input.press("Enter");
};

/** Which layout the selected container has. */
const layout = (page: Page): Locator =>
  page
    .locator("ods-layout-rules")
    .getByRole("combobox", { name: "Layout", exact: true });

/** The frame of an outline on the display. */
const frameOf = async (page: Page, id: string) => {
  const styles = await outline(page, id).evaluate(({ style }: HTMLElement) => [
    style.left,
    style.top,
    style.width,
    style.height,
  ]);
  const { width, height } = DISPLAY;
  const extents = [width, height, width, height];
  return styles.map((value, index) =>
    Math.round((Number.parseFloat(value) / 100) * extents[index])
  );
};

/** A point of the display, in page coordinates. */
const pagePoint = async (page: Page, x: number, y: number) => {
  const canvas = await page.locator(".canvas").boundingBox();
  if (!canvas) throw new Error("The canvas is not visible");
  return {
    x: canvas.x + (x / DISPLAY.width) * canvas.width,
    y: canvas.y + (y / DISPLAY.height) * canvas.height,
  };
};

const box = (
  id: string,
  name: string,
  layoutRules: ContainerItem["layoutRules"]
): ContainerItem => ({
  id,
  name,
  kind: "container",
  locked: false,
  hidden: false,
  x: 0,
  y: 0,
  width: 30,
  height: 30,
  grouped: false,
  background: null,
  children: [],
  layoutRules,
});

/**
 * A row 200 pixels wide at (100, 100). "Wide" takes all of it and leaves "Rest" nothing;
 * when "Wide" is hidden, "Rest" gets the whole row.
 */
const dashboard: Dashboard = {
  id: "row-of-two",
  schemaVersion: 1,
  name: "Row of two",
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
  },
  items: [
    box("free", "Free", undefined),
    {
      ...box("row", "Row", { display: "flex" }),
      x: 100,
      y: 100,
      width: 200,
      height: 60,
      children: [
        {
          ...box("wide", "Wide", { w: 200 }),
          children: [
            {
              id: "heading",
              name: "Heading",
              kind: "widget",
              locked: false,
              hidden: false,
              widget: {
                type: "section-title",
                version: "1.0.0",
                sources: {},
                options: { text: "First" },
                fallbackSize: { width: 280, height: 48 },
              },
              layout: { padding: 0 },
              frame: { x: 0, y: 0, width: 80, height: 24 },
            },
          ],
        },
        box("rest", "Rest", { grow: 1 }),
      ],
    },
  ],
  createdAt: "2026-09-18T10:00:00+00:00",
  updatedAt: "2026-09-18T10:00:00+00:00",
};

/** A Grid with settings that only YAML can write, and an Inklet with options and a template. */
const sensors: Dashboard = {
  ...dashboard,
  id: "sensors",
  name: "Sensor grid",
  items: [
    {
      ...box("grid", "Sensors", {
        display: "grid",
        columns: ["2fr", "1fr"],
        rows: ["1fr", "2fr"],
        gap: 4,
        padding: [8, 16],
      }),
      x: 20,
      y: 30,
      width: 300,
      height: 200,
      children: [
        {
          id: "title",
          name: "Title",
          kind: "widget",
          locked: false,
          hidden: false,
          expressions: {
            visible: "{{ is_state('sun.sun', 'above_horizon') }}",
          },
          layoutRules: { span: 2 },
          widget: {
            type: "section-title",
            version: "1.0.0",
            sources: {},
            options: { text: "Climate" },
            fallbackSize: { width: 280, height: 48 },
          },
          layout: { padding: 3 },
          frame: { x: 0, y: 0, width: 80, height: 24 },
        },
        box("cell", "Cell", { aspect_ratio: 2 }),
      ],
    },
  ],
};

/** A row with a text, an Inklet, a Grid and an absolute container in it. */
const labels: Dashboard = {
  ...dashboard,
  id: "labels",
  name: "Label row",
  items: [
    {
      ...box("line", "Line", { display: "flex", gap: 10 }),
      x: 40,
      y: 50,
      width: 300,
      height: 100,
      children: [
        {
          id: "label",
          name: "Label",
          kind: "primitive",
          locked: false,
          hidden: false,
          layoutRules: { w: 60 },
          primitive: {
            type: "text",
            value: "Kitchen",
            x: 10,
            y: 10,
            size: 20,
            font: "ppb.ttf",
            color: "black",
            anchor: "lt",
          },
        },
        {
          id: "value",
          name: "Value",
          kind: "widget",
          locked: false,
          hidden: false,
          widget: {
            type: "section-title",
            version: "1.0.0",
            sources: {},
            options: { text: "21 °C" },
            fallbackSize: { width: 280, height: 48 },
          },
          layout: { padding: 0 },
          frame: { x: 0, y: 0, width: 80, height: 24 },
        },
        box("inner", "Inner", {
          display: "grid",
          columns: 2,
          shrink: 0,
          rows: 2,
        }),
        {
          id: "photo",
          name: "Photo",
          kind: "primitive",
          locked: false,
          hidden: false,
          layoutRules: { w: 20, aspect_ratio: 1 },
          primitive: {
            type: "dlimg",
            url: "/media/local/image.png",
            x: 0,
            y: 0,
            xsize: 20,
            ysize: 20,
          },
        },
        {
          ...box("fixed", "Fixed", { grow: 2 }),
          layoutRules: { grow: 2 },
          children: [box("deep", "Deep", undefined)],
        },
      ],
    },
  ],
};

const inklet = (
  id: string,
  name: string,
  frame: { x: number; y: number; width: number; height: number }
): StudioItem => ({
  id,
  name,
  kind: "widget",
  locked: false,
  hidden: false,
  widget: {
    type: "section-title",
    version: "1.0.0",
    sources: {},
    options: { text: name },
    fallbackSize: { width: 280, height: 48 },
  },
  layout: { padding: 0 },
  frame,
});

/** A row with so many texts that their names fill a small screen several times. */
const crowded: Dashboard = {
  ...labels,
  id: "crowded",
  name: "Crowded row",
  items: labels.items.map((item) => ({
    ...item,
    children: Array.from({ length: 60 }, (_, index) => ({
      id: `text-${index}`,
      name: `The temperature in the living room, number ${index}`,
      kind: "primitive",
      locked: false,
      hidden: false,
      layoutRules: { w: 3 },
      primitive: { type: "text", value: "Kitchen", x: 0, y: 0, size: 20 },
    })),
  })),
};

/** The same for a display that a picture can be sent to. */
const sendable: Dashboard = {
  ...crowded,
  id: "sendable",
  name: "Sendable row",
  display: { ...crowded.display, deviceId: "hallway" },
};

/** Absolute containers: an empty one, one drawn from right to left, one with a pattern. */
const placed: Dashboard = {
  ...dashboard,
  id: "placed",
  name: "Placed by hand",
  items: [
    { ...box("empty", "Empty", undefined), width: 100, height: 60 },
    {
      ...box("pair", "Pair", undefined),
      x: 20,
      y: 100,
      width: 200,
      height: 80,
      children: [
        inklet("second", "Second", { x: 90, y: 0, width: 50, height: 30 }),
        inklet("first", "First", { x: 5, y: 10, width: 60, height: 40 }),
      ],
    },
    {
      ...box("wall", "Wall", undefined),
      x: 240,
      y: 100,
      width: 120,
      height: 80,
      children: [
        {
          id: "pattern",
          name: "Pattern",
          kind: "primitive",
          locked: false,
          hidden: false,
          primitive: {
            type: "rectangle_pattern",
            x_start: 0,
            y_start: 0,
            x_size: 10,
            y_size: 10,
            x_offset: 5,
            y_offset: 5,
            x_repeat: 2,
            y_repeat: 2,
            fill: "black",
            outline: "black",
            width: 1,
          },
        },
      ],
    },
  ],
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    (stored) => {
      window.__ODS_PROMO__ = { dashboards: stored };
    },
    [dashboard, sensors, labels, crowded, sendable, placed]
  );
  await openGallery(page);
  await openDashboard(page, dashboard.name);
});

const NOTICE = /is in an automatic layout/;

test("draws the outlines where the backend placed the elements", async ({
  page,
}) => {
  expect(await frameOf(page, "wide")).toEqual([100, 100, 200, 60]);
  await expect(outline(page, "rest")).toHaveCount(0);
  await outline(page, "wide").click();
  await expect(row(page, "wide")).toHaveClass(/active/);
});

test("hiding an element removes its outline before the new picture is there", async ({
  page,
}) => {
  await row(page, "wide").click();
  await expect(outline(page, "wide")).toHaveClass(/selected/);
  await onCommand(page, PREVIEW, "wait");

  await page.getByRole("button", { name: "Hide Wide" }).click();

  await expect(outline(page, "wide")).toHaveCount(0);
  await expect(row(page, "wide")).toHaveClass(/active/);
  await expect(page.getByText(/hidden or has no frame/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete Wide" })).toHaveCount(
    1
  );
  await expect(page.locator(".resize-handle, .rotate-handle")).toHaveCount(0);

  await expect(async () => {
    // The preview is asked for a moment after the edit, so the answer may not wait yet.
    await finishCommands(page);
    await expect(outline(page, "rest")).toBeVisible({ timeout: 100 });
  }).toPass();
  await expect(outline(page, "wide")).toHaveCount(0);
  expect(await frameOf(page, "rest")).toEqual([100, 100, 200, 60]);

  await page.getByRole("button", { name: "Show Wide" }).click();
  await expect(outline(page, "wide")).toHaveCount(0);
  await page.keyboard.press("Delete");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Delete Wide" })).toHaveCount(
    0
  );
  await expect(async () => {
    await finishCommands(page);
    await expect(outline(page, "wide")).toBeVisible({ timeout: 100 });
  }).toPass();

  await expect(outline(page, "wide")).toHaveClass(/selected/);
  await expect(outline(page, "rest")).toHaveCount(0);
});

test("an element without a size is selected in the tree, not on the canvas", async ({
  page,
}) => {
  await row(page, "rest").click();

  await expect(outline(page, "rest")).toHaveClass(/selected/);
  await expect(page.locator(".selection-size")).toHaveText("0 × 60");
  await expect(page.locator(".resize-handle, .rotate-handle")).toHaveCount(0);

  const point = await pagePoint(page, 300.5, 130);
  await page.mouse.click(point.x, point.y);
  await expect(page.locator(".layer-row.active")).toHaveCount(0);
  await expect(outline(page, "rest")).toHaveCount(0);
});

test("an element that gets a size back can be clicked again", async ({
  page,
}) => {
  await row(page, "wide").hover();
  await page.getByRole("button", { name: "Hide Wide" }).click();

  await outline(page, "rest").click();

  await expect(row(page, "rest")).toHaveClass(/active/);
  await expect(page.locator(".selection-size")).toHaveText("200 × 60");
});

test("arranged elements keep their place across the tree, keyboard and canvas", async ({
  page,
}) => {
  const wide = outline(page, "wide");
  await wide.click();
  const before = await callCount(page, PREVIEW);
  await expect(page.locator(".resize-handle")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Delete Wide" })).toHaveCount(
    0
  );
  await page.keyboard.press("Control+c");
  await wide.click({ button: "right" });
  for (const name of [/^Duplicate/, /^Delete/, /^Paste/, /^Cut/]) {
    await expect(page.getByRole("menuitem", { name })).toBeDisabled();
  }
  await page.keyboard.press("Escape");
  for (const key of [
    "ArrowRight",
    "Control+d",
    "Control+v",
    "Control+x",
    "Delete",
  ]) {
    await page.keyboard.press(key);
  }
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await row(page, "wide").dragTo(page.locator(".root-row"));
  await wide.dragTo(outline(page, "free"));
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Save", exact: true })
  ).toBeDisabled();
  expect(await callCount(page, PREVIEW)).toBe(before);
});

test("an absolute item cannot be dropped into an automatic container", async ({
  page,
}) => {
  const free = outline(page, "free");
  const before = await frameOf(page, "free");
  await free.dragTo(outline(page, "wide"));
  expect(await frameOf(page, "free")).toEqual(before);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Save", exact: true })
  ).toBeDisabled();
  await free.click();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
});

test("editing a nested Inklet keeps automatic rules through history and reopening", async ({
  page,
}) => {
  const original = await exportAs(page, "JSON");
  await libraryItem(page, "Circle").click();
  await importFile(page, original.text);
  await page
    .locator("ods-import-dialog")
    .getByRole("button", { name: "Import", exact: true })
    .click();
  await expect(page.locator("ods-import-dialog")).toHaveCount(0);
  await row(page, "heading").click();
  await expect(page.getByText(NOTICE)).toBeVisible();
  const input = page
    .locator("ods-inspector")
    .getByLabel("Text", { exact: true });
  await input.fill("Living room");
  await input.press("Enter");
  await page.getByRole("button", { name: "Undo" }).click();
  await row(page, "heading").click();
  await expect(input).toHaveValue("First");
  await page.getByRole("button", { name: "Redo" }).click();
  const save = page.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await expect(save).toBeDisabled();
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await openDashboard(page, dashboard.name);
  await row(page, "heading").click();
  await expect(input).toHaveValue("Living room");
  const exported = parse((await exportAs(page, "YAML")).text);
  expect(exported.dashboard.items).toMatchObject([
    { id: "free" },
    {
      layoutRules: { display: "flex" },
      children: [
        {
          layoutRules: { w: 200 },
          children: [
            {
              widget: {
                fallbackSize: { width: 280, height: 48 },
                options: { text: "Living room" },
              },
            },
          ],
        },
        { layoutRules: { grow: 1 } },
      ],
    },
  ]);
});

test("a mixed selection cannot move or duplicate its absolute member", async ({
  page,
}) => {
  const free = outline(page, "free");
  await outline(page, "wide").click();
  await free.click({ modifiers: ["Shift"] });
  await expect(page.locator(".layer-row.active")).toHaveCount(2);
  await page.keyboard.press("Control+d");
  await page.keyboard.press("ArrowRight");
  await free.dragTo(page.locator(".canvas"), {
    targetPosition: { x: 130, y: 60 },
  });
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  expect(await frameOf(page, "free")).toEqual([0, 0, 30, 30]);
});

test("delete confirmation checks placement again while a fresh preview is pending", async ({
  page,
}) => {
  await row(page, "wide").click();
  await page.getByRole("button", { name: "Hide Wide" }).click();
  await expect(outline(page, "rest")).toBeVisible();
  await onCommand(page, PREVIEW, "wait");
  await page.getByRole("button", { name: "Delete Wide" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  // A command already in flight shows the item while confirmation is open.
  await page.getByRole("button", { name: "Show Wide" }).dispatchEvent("click");
  await page.getByRole("button", { name: "Delete element" }).click();
  await expect(row(page, "wide")).toHaveCount(1);
});

test("a cancelled pointer cannot discard the next unsaved edit on a rejected drop", async ({
  page,
}) => {
  const free = outline(page, "free");
  const before = await frameOf(page, "free");
  const start = await pagePoint(page, 15, 15);
  const end = await pagePoint(page, 65, 55);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 4 });
  expect(await frameOf(page, "free")).not.toEqual(before);
  await page.evaluate(() =>
    window.dispatchEvent(new PointerEvent("pointercancel"))
  );
  await page.mouse.up();
  expect(await frameOf(page, "free")).toEqual(before);
  const save = page.getByRole("button", { name: "Save", exact: true });
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(save).toBeDisabled();
  await expect(undo).toBeDisabled();
  const name = page.getByRole("textbox", { name: "Dashboard name" });
  await name.fill("New name");
  await name.press("Enter");
  await free.dragTo(outline(page, "wide"));
  await expect(name).toHaveValue("New name");
  await expect(save).toBeEnabled();
  await undo.click();
  await expect(name).toHaveValue(dashboard.name);
  await expect(undo).toBeDisabled();
});

test.describe("the layout of a container", () => {
  const rules = (page: Page) => page.locator("ods-layout-rules");
  const field = (page: Page, name: string) =>
    rules(page).getByRole("spinbutton", { name, exact: true });
  const choice = (page: Page, group: string, name: string) =>
    rules(page)
      .getByRole("group", { name: group, exact: true })
      .getByRole("button", { name, exact: true });
  const dialog = (page: Page) => page.locator("ods-confirm-dialog");
  const storedItems = async (page: Page) =>
    parse((await exportAs(page, "YAML")).text).dashboard.items;
  /** The Grid of the dashboard with other rules; everything else stays as it was. */
  const withRules = (layoutRules: Record<string, unknown>) => {
    const [grid] = sensors.items as ContainerItem[];
    return { ...structuredClone(grid), layoutRules };
  };
  const RULES = {
    display: "grid",
    columns: ["2fr", "1fr"],
    rows: ["1fr", "2fr"],
    gap: 4,
    padding: [8, 16],
  };

  test.beforeEach(async ({ page }) => {
    await button(page, "Dashboards").click();
    await openDashboard(page, sensors.name);
    await row(page, "grid").click();
  });

  test("a new gap keeps every other setting through history, saving and export", async ({
    page,
  }) => {
    const before = await frameOf(page, "cell");
    await expect(field(page, "Gap")).toHaveValue("4");
    await commit(field(page, "Gap"), "20");
    await expect(field(page, "Gap")).toBeFocused();
    await expect.poll(() => frameOf(page, "cell")).not.toEqual(before);
    await button(page, "Undo").click();
    await expect(field(page, "Gap")).toHaveValue("4");
    await expect(button(page, "Undo")).toBeDisabled();
    await button(page, "Redo").click();
    await button(page, "Save").click();
    await expect(button(page, "Save")).toBeDisabled();
    await button(page, "Dashboards").click();
    await openDashboard(page, sensors.name);
    await row(page, "grid").click();
    await expect(field(page, "Gap")).toHaveValue("20");
    expect(await storedItems(page)).toEqual([withRules({ ...RULES, gap: 20 })]);
  });

  test("opening and selecting writes nothing", async ({ page }) => {
    await expect(layout(page)).toHaveValue("grid");
    await expect(button(page, "Undo")).toBeDisabled();
    await expect(button(page, "Save")).toBeDisabled();
    expect(await storedItems(page)).toEqual(sensors.items);
  });

  test("custom settings are shown and only given up on purpose", async ({
    page,
  }) => {
    const columns = rules(page).getByLabel("Columns", { exact: true });
    await expect(columns).toHaveValue("Custom: 2fr 1fr");
    await expect(columns).toBeDisabled();
    await expect(
      rules(page).getByLabel("Padding", { exact: true })
    ).toHaveValue("Custom: 8 16");

    await button(page, "Use 2 equal columns").click();
    await expect(field(page, "Columns")).toHaveValue("2");
    await expect(field(page, "Columns")).toBeFocused();
    await button(page, "Undo").click();
    await expect(columns).toHaveValue("Custom: 2fr 1fr");
    await button(page, "Redo").click();
    await button(page, "Use 8 px on all sides").click();
    await expect(field(page, "Padding")).toHaveValue("8");
    await button(page, "Remove Rows").click();
    await expect(layout(page)).toBeFocused();
    await expect(rules(page).getByText("Set in YAML")).toHaveCount(0);
    expect(await storedItems(page)).toEqual([
      withRules({ display: "grid", columns: 2, gap: 4, padding: 8 }),
    ]);
  });

  test("another layout asks before it drops custom settings", async ({
    page,
  }) => {
    await layout(page).selectOption("Row");
    await expect(dialog(page).getByRole("listitem")).toHaveText([
      "Sensors: Columns 2fr 1fr",
      "Sensors: Rows 1fr 2fr",
    ]);
    await dialog(page).getByRole("button", { name: "Cancel" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(layout(page)).toHaveValue("grid");
    await expect(button(page, "Undo")).toBeDisabled();

    await layout(page).selectOption("Row");
    await dialog(page).getByRole("button", { name: "Change layout" }).click();
    await expect(layout(page)).toHaveValue("row");
    const [grid] = await storedItems(page);
    expect(grid.layoutRules).toEqual({
      display: "flex",
      gap: 4,
      padding: [8, 16],
    });
    // The span has no meaning in a row; the ratio has.
    expect(grid.children[0].layoutRules).toEqual({});
    expect(grid.children[1].layoutRules).toEqual({ aspect_ratio: 2 });

    // Nothing custom is lost between a row and a column, so there is no question.
    await layout(page).selectOption("Column");
    await expect(dialog(page)).toHaveCount(0);
    await choice(page, "Horizontal", "Center").click();
    await choice(page, "Vertical", "Spread").click();
    await rules(page).getByRole("switch", { name: "Wrap" }).check();
    expect((await storedItems(page))[0].layoutRules).toEqual({
      display: "flex",
      direction: "column",
      gap: 4,
      padding: [8, 16],
      align: "center",
      justify: "space-between",
      wrap: true,
    });
    for (let step = 0; step < 5; step += 1) {
      await button(page, "Undo").click();
    }
    await expect(button(page, "Undo")).toBeDisabled();
    expect(await storedItems(page)).toEqual(sensors.items);
  });

  test("gaps of their own replace the common one", async ({ page }) => {
    await rules(page).getByText("Row and column gaps").click();
    await expect(field(page, "Row gap")).toHaveAttribute("placeholder", "4");
    await commit(field(page, "Row gap"), "2.5");
    await expect(rules(page).getByText(/Gap has no effect/)).toHaveCount(0);
    await commit(field(page, "Column gap"), "6");
    await expect(rules(page).getByText(/Gap has no effect/)).toBeVisible();
    await commit(field(page, "Row gap"), "");
    await commit(field(page, "Column gap"), "");
    await expect(field(page, "Column gap")).toBeVisible();
    expect(await storedItems(page)).toEqual(sensors.items);
  });

  test("a number shows what is stored, and a fraction is a valid number", async ({
    page,
  }) => {
    await button(page, "Use 2 equal columns").click();
    for (const value of ["2.4", ""]) {
      await commit(field(page, "Columns"), value);
      await expect(field(page, "Columns")).toHaveValue("2");
    }
    await commit(field(page, "Gap"), "0");
    for (const value of ["-5", ""]) {
      await commit(field(page, "Gap"), value);
      await expect(field(page, "Gap")).toHaveValue("0");
    }
    // The fields for a place use the same control.
    const x = page.locator('.properties input[data-field="x"]');
    await commit(x, "9999");
    await expect(x).toHaveValue("800");
    await commit(x, "9998");
    await expect(x).toHaveValue("800");

    await commit(field(page, "Gap"), "2.5");
    const isValid = (input: Locator) =>
      input.evaluate((element: HTMLInputElement) => element.checkValidity());
    expect(await isValid(field(page, "Gap"))).toBe(true);
    await field(page, "Gap").press("ArrowUp");
    await field(page, "Gap").press("Enter");
    await expect(field(page, "Gap")).toHaveValue("3.5");
    // A count stays a whole number.
    await field(page, "Columns").fill("2.5");
    expect(await isValid(field(page, "Columns"))).toBe(false);
  });

  test("the step buttons go one step past the display, as far as typing does", async ({
    page,
  }) => {
    const { width, height } = DISPLAY;
    const edges = [
      ["x", width],
      ["y", height],
      ["width", width],
      ["height", height],
    ] as const;
    for (const [key, edge] of edges) {
      const number = page.locator(`input[data-field="${key}"]`);
      const control = page
        .locator(".properties ods-property-field")
        .filter({ has: number });
      await commit(number, String(edge));
      await number.hover();
      await control.getByRole("button", { name: "Increase" }).click();
      await expect(number).toHaveValue(String(edge + 1));
    }
  });

  test("the outermost container has a place and a size, and locking stops both", async ({
    page,
  }) => {
    const number = (key: string) =>
      page.locator(`.properties input[data-field="${key}"]`);
    await commit(number("x"), "40");
    await commit(number("width"), "250");
    await expect.poll(() => frameOf(page, "grid")).toEqual([40, 30, 250, 200]);
    expect(await storedItems(page)).toEqual([
      { ...structuredClone(sensors.items[0]), x: 40, width: 250 },
    ]);
    await expect(page.locator(".resize-handle")).toHaveCount(0);

    await button(page, "Lock Sensors").click();
    await expect(number("x")).toBeDisabled();
    await expect(field(page, "Gap")).toBeDisabled();
    await expect(layout(page)).toBeDisabled();
    await expect(button(page, "Use 2 equal columns")).toBeDisabled();
    await expect(button(page, "Remove Rows")).toBeDisabled();
  });
});

test.describe("the size of an element in a container", () => {
  const properties = (page: Page) => page.locator(".properties");
  const number = (page: Page, name: string) =>
    properties(page).getByRole("spinbutton", { name, exact: true });
  const unit = (page: Page, name: string) =>
    properties(page).getByRole("combobox", { name: `Unit of ${name}` });
  const storedRules = async (page: Page, id: string) => {
    const { dashboard: stored } = parse((await exportAs(page, "YAML")).text);
    const children: ContainerItem[] = stored.items[0].children;
    return children.find((child) => child.id === id)?.layoutRules;
  };
  const open = async (page: Page, name: string, id: string) => {
    await button(page, "Dashboards").click();
    await openDashboard(page, name);
    await row(page, id).click();
  };

  test("shows the place in the container and lets nobody type it", async ({
    page,
  }) => {
    await open(page, labels.name, "value");
    const x = number(page, "X");
    await expect(x).toHaveValue("70");
    await expect(number(page, "Y")).toHaveValue("0");
    await expect(x).not.toBeEditable();
    await x.focus();
    await expect(x).toBeFocused();
    await expect(properties(page).getByText(NOTICE)).toHaveCount(0);
    await expect(
      properties(page).getByText(/container decides the place/)
    ).toBeVisible();
    // A new width of the element before it moves it, once the picture is there.
    await row(page, "label").click();
    await commit(number(page, "Width"), "100");
    await row(page, "value").click();
    await expect(x).toHaveValue("110");
  });

  test("a size is set, changed to a percentage and reset, one step at a time", async ({
    page,
  }) => {
    await open(page, labels.name, "value");
    const width = number(page, "Width");
    await expect(width).toHaveValue("");
    await expect(width).toHaveAttribute("placeholder", "80");
    await expect(unit(page, "width")).toHaveValue("auto");
    await expect(button(page, "Reset width to Auto")).toHaveCount(0);

    await commit(width, "120.5");
    await expect(width).toBeFocused();
    await expect(unit(page, "width")).toHaveValue("px");
    await expect.poll(async () => (await frameOf(page, "value"))[2]).toBe(121);
    expect(await storedRules(page, "value")).toEqual({ w: 120.5 });

    await unit(page, "width").focus();
    await unit(page, "width").selectOption("%");
    await expect(width).toHaveValue("40");
    await expect(unit(page, "width")).toBeFocused();
    // The number of pixels it has is not a percentage to start from.
    await expect(width).toHaveAttribute("placeholder", "");
    await commit(width, "12.5");
    expect(await storedRules(page, "value")).toEqual({ w: "12.5%" });

    await button(page, "Reset width to Auto").click();
    await expect(width).toHaveValue("");
    await expect(width).toBeFocused();
    expect(await storedRules(page, "value")).toBeUndefined();

    for (const value of ["12.5", "40", "120.5", ""]) {
      await button(page, "Undo").click();
      await expect(width).toHaveValue(value);
    }
    await expect(button(page, "Undo")).toBeDisabled();
  });

  test("a size goes on from the new frames after the display has changed", async ({
    page,
  }) => {
    await open(page, labels.name, "value");
    const width = number(page, "Width");
    await commit(width, "120");
    await unit(page, "width").selectOption("%");
    await expect(width).toHaveValue("40");

    await page.getByRole("button", { name: /^Dashboard settings/ }).click();
    const settings = page.getByRole("dialog", { name: "Dashboard settings" });
    await settings.getByRole("spinbutton", { name: "Width" }).fill("100");
    await settings.getByRole("button", { name: "Apply", exact: true }).click();
    // A display takes twice its size, so the container is 200 instead of 300 wide.
    const review = page.getByRole("dialog", { name: "On the new display" });
    await expect(review).toContainText("Line");
    await review.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(review).toHaveCount(0);

    await expect(page.locator(".workspace-meta")).toContainText("100 × 300 px");
    await row(page, "value").click();
    await expect(width).toHaveValue("40");
    await expect(number(page, "X")).toHaveValue("70");
    await expect(number(page, "Height")).toHaveAttribute("placeholder", "100");
    await unit(page, "width").selectOption("px");
    await expect(width).toHaveValue("80");
    expect(await storedRules(page, "value")).toEqual({ w: 80 });

    await button(page, "Undo").click();
    await expect(width).toHaveValue("40");
    await button(page, "Undo").click();
    await expect(page.locator(".workspace-meta")).toContainText("400 × 300 px");
    await expect(width).toHaveValue("40");
    await unit(page, "width").selectOption("px");
    await expect(width).toHaveValue("120");
  });

  test("the step buttons and arrow keys start from the size it has", async ({
    page,
  }) => {
    await open(page, labels.name, "value");
    await number(page, "Width").focus();
    await page.keyboard.press("ArrowUp");
    await expect(number(page, "Width")).toHaveValue("81");
    const height = number(page, "Height");
    await height.hover();
    await properties(page)
      .locator("ods-property-field")
      .filter({ has: page.locator('input[data-field="h"]') })
      .getByRole("button", { name: "Decrease" })
      .click();
    await expect(height).toHaveValue("99");
    expect(await storedRules(page, "value")).toEqual({ w: 81, h: 99 });
    // An Inklet is no larger than Studio draws it.
    await commit(number(page, "Width"), "5000");
    await expect(number(page, "Width")).toHaveValue("800");
  });

  test("limits are closed until one is set", async ({ page }) => {
    await open(page, labels.name, "value");
    const smallest = number(page, "Smallest width");
    await expect(smallest).toBeHidden();
    await properties(page).getByText("Smallest and largest size").click();
    await expect(unit(page, "smallest width")).toHaveValue("auto");
    await commit(smallest, "30");
    await unit(page, "largest height").selectOption("%");
    expect(await storedRules(page, "value")).toEqual({
      min_w: 30,
      max_h: "100%",
    });
    await row(page, "line").click();
    await row(page, "value").click();
    await expect(smallest).toHaveValue("30");
    await button(page, "Remove smallest width").click();
    await expect(smallest).toHaveValue("");
    expect(await storedRules(page, "value")).toEqual({ max_h: "100%" });
  });

  test("an element can cover several columns and rows of a grid", async ({
    page,
  }) => {
    await open(page, sensors.name, "title");
    const columns = number(page, "Columns wide");
    await expect(columns).toHaveValue("2");
    await commit(columns, "1");
    await commit(number(page, "Rows high"), "3");
    await expect(
      properties(page).getByRole("switch", { name: "Fill the rest" })
    ).toHaveCount(0);
    expect(await storedRules(page, "title")).toEqual({ row_span: 3 });
    // The space inside the frame of an Inklet stays its own setting.
    await commit(number(page, "Inner padding"), "5");
    await expect(number(page, "Inner padding")).toHaveValue("5");
  });

  test("an element can take what the others leave", async ({ page }) => {
    await open(page, labels.name, "fixed");
    const fill = properties(page).getByRole("switch", {
      name: "Fill the rest",
    });
    // A share of 2 is from YAML, and the switch cannot show it.
    await expect(fill).toHaveCount(0);
    await button(page, "Remove Grow").click();
    await expect(fill).not.toBeChecked();
    await expect(fill).toBeFocused();
    await fill.check();
    expect(await storedRules(page, "fixed")).toEqual({ grow: 1 });
    await expect(number(page, "Columns wide")).toHaveCount(0);
    await fill.uncheck();
    expect(await storedRules(page, "fixed")).toBeUndefined();
  });

  test("the size of a picture has names of its own", async ({ page }) => {
    await open(page, labels.name, "photo");
    await expect(number(page, "Width")).toHaveValue("20");
    await commit(number(page, "Picture width"), "60");
    await expect(number(page, "Picture width")).toHaveValue("60");
    await expect(number(page, "Picture height")).toHaveValue("20");
    await expect(number(page, "Width")).toHaveValue("20");
    // There is no layout of its own to go to, so the first field is next.
    await button(page, "Remove Aspect ratio").click();
    await expect(number(page, "Width")).toBeFocused();
  });

  test("a text keeps its font size and anchor, not its coordinates", async ({
    page,
  }) => {
    await open(page, labels.name, "label");
    await commit(number(page, "Size"), "28");
    await expect(number(page, "Size")).toHaveValue("28");
    await expect(
      properties(page).getByRole("button", { name: "Anchor", exact: true })
    ).toBeVisible();
    await expect(number(page, "Rotation")).toHaveCount(0);
    await expect(properties(page).getByLabel("Expression for X")).toHaveCount(
      0
    );
    await expect(properties(page).getByText("Align in Parent")).toHaveCount(0);
  });

  test("a nested container has its own size and its own arrangement", async ({
    page,
  }) => {
    await open(page, labels.name, "inner");
    await commit(number(page, "Width"), "90");
    await commit(number(page, "Gap"), "6");
    await button(page, "Remove Shrink").click();
    await expect(layout(page)).toBeFocused();
    expect(await storedRules(page, "inner")).toEqual({
      display: "grid",
      columns: 2,
      rows: 2,
      w: 90,
      gap: 6,
    });
    await expect(button(page, "Remove Rows")).toBeVisible();
    await expect(number(page, "Columns wide")).toHaveCount(0);
  });

  test("a hidden or locked element, and one in an absolute container", async ({
    page,
  }) => {
    await open(page, labels.name, "value");
    await button(page, "Hide Value").click();
    await expect(number(page, "X")).toHaveValue("");
    await expect(number(page, "X")).toHaveAttribute("placeholder", "—");
    await expect(number(page, "Width")).toHaveAttribute("placeholder", "");
    await unit(page, "width").selectOption("px");
    await expect(number(page, "Width")).toHaveValue("100");

    await button(page, "Lock Value").click();
    await expect(number(page, "Width")).toBeDisabled();
    await expect(unit(page, "width")).toBeDisabled();
    await expect(button(page, "Reset width to Auto")).toBeDisabled();
    await expect(number(page, "Inner padding")).toBeDisabled();

    await row(page, "deep").click();
    await expect(page.getByText(NOTICE)).toBeVisible();
    await expect(number(page, "Width")).toHaveCount(0);
  });
});

test.describe("a container that starts or stops arranging its elements", () => {
  const FREE = "opendisplay_studio/free_container";
  const RELOAD = "opendisplay_studio/reload_widgets";
  const stored = async (page: Page, id: string): Promise<ContainerItem> => {
    const { dashboard: exported } = parse((await exportAs(page, "YAML")).text);
    const items: ContainerItem[] = exported.items;
    const found = items.find((item) => item.id === id);
    if (!found) throw new Error(`No container ${id}`);
    return found;
  };
  const open = async (page: Page, name: string, id: string) => {
    await button(page, "Dashboards").click();
    await openDashboard(page, name);
    await row(page, id).click();
  };
  const refusal = (page: Page) =>
    page.locator("ods-layout-rules").getByRole("alert");

  /** "Line" has settings that only YAML can write, so there is a question first. */
  const makeLineAbsolute = async (page: Page) => {
    await layout(page).selectOption("Absolute");
    await page
      .locator("ods-confirm-dialog")
      .getByRole("button", { name: "Change layout" })
      .click();
  };

  test("an empty one becomes a row and absolute again, one undo each", async ({
    page,
  }) => {
    await open(page, placed.name, "empty");
    const before = await stored(page, "empty");
    const rules = page.locator("ods-layout-rules");
    const gap = rules.getByRole("spinbutton", { name: "Gap", exact: true });
    await expect(layout(page)).toHaveValue("absolute");
    await expect(gap).toHaveCount(0);

    await layout(page).focus();
    await layout(page).selectOption("Row");
    await expect(gap).toHaveValue("8");
    await expect(layout(page)).toBeFocused();
    const layoutRules = { display: "flex", gap: 8, padding: 8 };
    expect(await stored(page, "empty")).toEqual({ ...before, layoutRules });

    await layout(page).focus();
    await layout(page).selectOption("Absolute");
    await expect(gap).toHaveCount(0);
    await expect(layout(page)).toBeFocused();
    expect(await stored(page, "empty")).toEqual(before);

    await button(page, "Undo").click();
    await expect(layout(page)).toHaveValue("row");
    await button(page, "Undo").click();
    await expect(layout(page)).toHaveValue("absolute");
    await expect(button(page, "Undo")).toBeDisabled();
  });

  test("the elements keep their order and size, and then the place they got", async ({
    page,
  }) => {
    await open(page, placed.name, "pair");
    await layout(page).selectOption("Row");
    expect((await stored(page, "pair")).children).toMatchObject([
      { id: "first", layoutRules: { w: 60, h: 40 } },
      { id: "second", layoutRules: { w: 50, h: 30 } },
    ]);
    const frames = async () => [
      await frameOf(page, "first"),
      await frameOf(page, "second"),
    ];
    // The harness gives them the height of the row and knows no padding.
    const arranged = [
      [20, 100, 60, 80],
      [88, 100, 50, 80],
    ];
    await expect.poll(frames).toEqual(arranged);

    await layout(page).selectOption("Absolute");
    await expect(layout(page)).toHaveValue("absolute");
    const { children } = await stored(page, "pair");
    expect(children.map((child) => child.layoutRules)).toEqual([
      undefined,
      undefined,
    ]);
    expect(await frames()).toEqual(arranged);
    // They can be placed by hand again.
    await outline(page, "first").click();
    await page.keyboard.press("ArrowRight");
    expect((await frameOf(page, "first"))[0]).toBeGreaterThan(arranged[0][0]);
  });

  test("an element that needs a fixed place is named, until it is in a group", async ({
    page,
  }) => {
    await open(page, placed.name, "wall");
    await layout(page).selectOption("Row");
    await expect(refusal(page)).toHaveText(
      /^\s*Pattern cannot be in a row\.\s+Its type needs a fixed place\.\s+Group it first\.\s*$/
    );
    await expect(layout(page)).toHaveValue("absolute");
    await expect(button(page, "Undo")).toBeDisabled();
    await row(page, "pair").click();
    await expect(refusal(page)).toHaveCount(0);
    await row(page, "wall").click();
    await expect(refusal(page)).toHaveCount(0);

    await row(page, "pattern").click();
    await page.keyboard.press("Control+g");
    // A group scales what is in it, so it has no layout.
    await expect(page.locator("ods-layout-rules")).toHaveCount(0);
    await row(page, "wall").click();
    await layout(page).selectOption("Row");
    await expect(layout(page)).toHaveValue("row");
    await expect(refusal(page)).toHaveCount(0);
  });

  test("custom settings are given up only on purpose", async ({ page }) => {
    await open(page, sensors.name, "grid");
    await layout(page).selectOption("Absolute");
    const dialog = page.locator("ods-confirm-dialog");
    await expect(dialog.getByRole("listitem")).toHaveText([
      "Sensors: Columns 2fr 1fr",
      "Sensors: Padding 8 16",
      "Sensors: Rows 1fr 2fr",
      "Cell: Aspect ratio 2",
    ]);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(layout(page)).toHaveValue("grid");
    expect(await callCount(page, FREE)).toBe(0);

    await layout(page).selectOption("Absolute");
    await dialog.getByRole("button", { name: "Change layout" }).click();
    await expect(layout(page)).toHaveValue("absolute");
    expect(await stored(page, "grid")).not.toHaveProperty("layoutRules");
  });

  test("an answer about elements that have changed since is ignored", async ({
    page,
  }) => {
    await open(page, labels.name, "line");
    await onCommand(page, FREE, "wait");
    await makeLineAbsolute(page);
    await expect(layout(page)).toHaveValue("row");
    const gap = page
      .locator("ods-layout-rules")
      .getByRole("spinbutton", { name: "Gap", exact: true });
    await commit(gap, "3");
    await finishCommands(page, FREE);
    await expect(gap).toHaveValue("3");
    await expect(layout(page)).toHaveValue("row");
    await button(page, "Undo").click();
    await expect(button(page, "Undo")).toBeDisabled();

    await makeLineAbsolute(page);
    await finishCommands(page, FREE);
    await expect(layout(page)).toHaveValue("absolute");
  });

  test("a layout starts from the picture of the last change, or not at all", async ({
    page,
  }) => {
    await open(page, labels.name, "label");
    const change = async (width: string) => {
      const input = page.locator('.properties input[data-field="w"]');
      await row(page, "label").click();
      await commit(input, width);
      await row(page, "fixed").click();
      await layout(page).selectOption("Column");
    };
    // "Fixed" takes what the elements before it leave, so it is narrower than before.
    await onCommand(page, PREVIEW, "wait");
    await change("100");
    await expect(layout(page)).toHaveValue("absolute");
    await finishCommands(page);
    await expect(layout(page)).toHaveValue("column");
    const { children } = await stored(page, "line");
    const fixed = children.find(({ id }) => id === "fixed");
    expect(fixed?.layoutRules).toMatchObject({ grow: 2, w: 30, h: 100 });
    await button(page, "Undo").click();

    await onCommand(page, PREVIEW, "refuse");
    await change("90");
    await expect(
      page.getByText("The layout could not be changed")
    ).toBeVisible();
    await expect(layout(page)).toHaveValue("absolute");
  });

  test("a failure changes nothing and says so", async ({ page }) => {
    await open(page, labels.name, "line");
    await onCommand(page, FREE, "refuse");
    await makeLineAbsolute(page);
    await expect(page.getByText("dashboard limit reached")).toBeVisible();
    await expect(layout(page)).toHaveValue("row");
    await expect(button(page, "Undo")).toBeDisabled();
  });

  /** From now on the answers to a command wait until the test lets each one go. */
  const holdAnswers = (page: Page, type: string) =>
    page.evaluate((held) => {
      const panel = document.querySelector("ods-app") as HTMLElement & {
        hass: { callWS: (message: { type: string }) => Promise<unknown> };
      };
      const { hass } = panel;
      const waiting: Array<() => void> = [];
      Object.assign(window, { heldAnswers: waiting });
      const callWS = async (message: { type: string }): Promise<unknown> => {
        const answer = await hass.callWS(message);
        if (message.type === held) {
          await new Promise<void>((resolve) => waiting.push(resolve));
        }
        return answer;
      };
      panel.hass = { ...hass, callWS };
    }, type);
  const heldCount = (page: Page): Promise<number> =>
    page.evaluate(() => Reflect.get(window, "heldAnswers").length);
  const release = (page: Page, index: number) =>
    page.evaluate((at) => Reflect.get(window, "heldAnswers")[at](), index);

  for (const order of ["first", "last"]) {
    test(`the last of two choices counts when its answer comes ${order}`, async ({
      page,
    }) => {
      await open(page, placed.name, "pair");
      await holdAnswers(page, PREVIEW);
      await commit(page.locator('.properties input[data-field="x"]'), "25");
      // The preview of the edit waits too, so each choice asks for a picture.
      await expect.poll(() => heldCount(page)).toBe(1);
      await layout(page).selectOption("Row");
      await layout(page).selectOption("Column");
      await expect.poll(() => heldCount(page)).toBe(3);

      const [row, column] = [1, 2];
      const answers = order === "first" ? [column, row] : [row, column];
      for (const answer of answers) await release(page, answer);

      await expect(layout(page)).toHaveValue("column");
      await button(page, "Undo").click();
      await expect(layout(page)).toHaveValue("absolute");
      await button(page, "Undo").click();
      await expect(button(page, "Undo")).toBeDisabled();
    });
  }

  for (const way of ["undo", "typing"]) {
    test(`an edit that is taken back by ${way} still ends the change before it`, async ({
      page,
    }) => {
      await open(page, labels.name, "line");
      await holdAnswers(page, FREE);
      await makeLineAbsolute(page);
      await expect.poll(() => heldCount(page)).toBe(1);
      const gap = page
        .locator("ods-layout-rules")
        .getByRole("spinbutton", { name: "Gap", exact: true });
      await commit(gap, "3");
      if (way === "undo") await button(page, "Undo").click();
      else await commit(gap, "10");
      await release(page, 0);
      await expect(gap).toHaveValue("10");
      await expect(layout(page)).toHaveValue("row");
    });
  }

  test("an answer that comes after leaving and coming back is ignored", async ({
    page,
  }) => {
    await open(page, labels.name, "line");
    await holdAnswers(page, FREE);
    await makeLineAbsolute(page);
    await expect.poll(() => heldCount(page)).toBe(1);
    await open(page, labels.name, "line");
    await release(page, 0);
    await expect(layout(page)).toHaveValue("row");
    await expect(button(page, "Undo")).toBeDisabled();
  });

  /** Loads the widgets again, and comes back before Home Assistant has answered. */
  const reloadLate = async (page: Page, name: string, id: string) => {
    await onCommand(page, RELOAD, "wait");
    await button(page, "Dashboards").click();
    await button(page, "Open settings").click();
    await page.getByRole("tab", { name: "Widgets" }).click();
    await button(page, "Reload widgets").click();
    await button(page, "Back to dashboards").click();
    await openDashboard(page, name);
    await row(page, id).click();
  };
  const reloaded = (page: Page) => page.getByText("Widgets reloaded");

  test("widgets that are loaded again end a change to absolute", async ({
    page,
  }) => {
    await reloadLate(page, labels.name, "line");
    await holdAnswers(page, FREE);
    await makeLineAbsolute(page);
    await expect.poll(() => heldCount(page)).toBe(1);
    await finishCommands(page, RELOAD);
    await expect(reloaded(page)).toBeVisible();
    await release(page, 0);
    await expect(layout(page)).toHaveValue("row");
    await expect(button(page, "Undo")).toBeDisabled();
  });

  test("a layout does not start from a picture with the widgets of before", async ({
    page,
  }) => {
    await reloadLate(page, placed.name, "pair");
    await expect(outline(page, "first")).toBeVisible();
    await holdAnswers(page, PREVIEW);
    await commit(page.locator('.properties input[data-field="x"]'), "25");
    await expect.poll(() => heldCount(page)).toBe(1);
    await layout(page).selectOption("Row");
    await expect.poll(() => heldCount(page)).toBe(2);
    await release(page, 0);
    await finishCommands(page, RELOAD);
    await expect(reloaded(page)).toBeVisible();
    await expect.poll(() => heldCount(page)).toBe(3);

    // The choice was made before that, and its picture too.
    await release(page, 1);
    await expect(layout(page)).toHaveValue("absolute");

    // The picture that is shown is of the elements as they are, but from before too.
    await layout(page).selectOption("Column");
    await expect.poll(() => heldCount(page)).toBe(4);
    await expect(layout(page)).toHaveValue("absolute");
    await release(page, 3);
    await expect(layout(page)).toHaveValue("column");
  });

  const note = (page: Page) =>
    page.getByText("These elements can look different now: Label");

  test("elements that look different are named, and one undo brings all back", async ({
    page,
  }) => {
    await open(page, labels.name, "line");
    const before = await stored(page, "line");
    await makeLineAbsolute(page);
    await expect(note(page)).toBeVisible();
    await button(page, "Undo").click();
    await expect(note(page)).toHaveCount(0);
    expect(await stored(page, "line")).toEqual(before);
    await expect(button(page, "Undo")).toBeDisabled();
  });

  test("the hint about them stays until it is closed", async ({ page }) => {
    await open(page, labels.name, "line");
    await makeLineAbsolute(page);
    await expect(note(page)).toBeVisible();
    // Longer than the messages that go by themselves, and other edits do not close it.
    await commit(page.locator('.properties input[data-field="x"]'), "45");
    await page.waitForTimeout(5500);
    await expect(note(page)).toBeVisible();
    await page.locator(".layout-note").getByText("Close").focus();
    await page.keyboard.press("Enter");
    await expect(note(page)).toHaveCount(0);
    await expect(layout(page)).toHaveValue("absolute");
  });

  test("the hint does not come back once undo has passed the change", async ({
    page,
  }) => {
    await open(page, labels.name, "line");
    await commit(page.locator('.properties input[data-field="x"]'), "45");
    await makeLineAbsolute(page);
    // Undo of something else keeps the hint.
    await commit(page.locator('.properties input[data-field="x"]'), "55");
    await button(page, "Undo").click();
    await expect(note(page)).toBeVisible();

    await button(page, "Undo").click();
    await expect(note(page)).toHaveCount(0);
    await button(page, "Undo").click();
    await button(page, "Redo").click();
    await button(page, "Redo").click();
    await row(page, "line").click();
    await expect(layout(page)).toHaveValue("absolute");
    await expect(note(page)).toHaveCount(0);
  });

  test("the hint is still there after a choice that fails", async ({
    page,
  }) => {
    await open(page, labels.name, "line");
    await makeLineAbsolute(page);
    await expect(note(page)).toBeVisible();

    await onCommand(page, PREVIEW, "refuse");
    await commit(page.locator('.properties input[data-field="x"]'), "45");
    await layout(page).selectOption("Row");
    await expect(
      page.getByText("The layout could not be changed")
    ).toBeVisible();
    await expect(note(page)).toBeVisible();
  });

  test("many long names leave room for the editor", async ({ page }) => {
    await open(page, crowded.name, "line");
    await layout(page).selectOption("Absolute");
    await page.setViewportSize({ width: 360, height: 740 });

    const hint = page.locator(".layout-note");
    await expect(hint).toContainText("number 59");
    await expect(hint.getByText("Close")).toBeInViewport({ ratio: 1 });
    expect((await hint.boundingBox())?.height).toBeLessThan(740 / 4);
    await expect(page.locator(".canvas")).toBeInViewport();
    // The names scroll, also without a mouse.
    await hint.getByRole("group").press("End");
    await expect
      .poll(() => hint.getByRole("group").evaluate((names) => names.scrollTop))
      .toBeGreaterThan(100);
  });

  test("the hint, that of a sent picture and that of a warning hide no other", async ({
    page,
  }) => {
    await page.goto("/?asleep");
    await page.evaluate(
      (itemName) =>
        window.__ODS_E2E__.setWarnings([
          { code: "elements_dropped", itemId: "text-1", itemName },
        ]),
      "The temperature in the living room ".repeat(10)
    );
    await openDashboard(page, sendable.name);
    await row(page, "line").click();
    const canvas = page.locator("ods-canvas img").first();
    const before = await canvas.boundingBox();
    await layout(page).selectOption("Absolute");
    const names = page.locator(".layout-note");
    await expect(names).toContainText("number 59");
    await button(page, "Send to device").click();
    const sent = page.locator("ods-delivery-status ha-alert");
    await expect(sent).toContainText("The display is asleep");
    // They lie over the canvas, which stays where it was.
    expect(await canvas.boundingBox()).toEqual(before);

    await page.setViewportSize({ width: 360, height: 740 });
    const warning = page.locator(".narrow-warning");
    await expect(warning).toContainText("The temperature");
    let bottom = 0;
    for (const hint of [sent, names, warning]) {
      const box = (await hint.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(bottom);
      bottom = box.y + box.height;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(360);
      const close = hint.getByRole("button");
      await expect(close).toBeInViewport({ ratio: 1 });
      // Nothing lies over it.
      await close.click({ trial: true });
    }

    await names.getByRole("button").click();
    await expect(names).toHaveCount(0);
    await expect(sent).toBeVisible();
    await warning.getByRole("button").click();
    await expect(warning).toHaveCount(0);
    await sent.getByRole("button").click();
    await expect(sent).toHaveCount(0);
  });

  test("the hint goes with another layout and with the dashboard", async ({
    page,
  }) => {
    await open(page, labels.name, "line");
    await makeLineAbsolute(page);
    await expect(note(page)).toBeVisible();
    await row(page, "deep").click();
    await layout(page).selectOption("Row");
    await expect(note(page)).toHaveCount(0);

    await button(page, "Undo").click();
    await button(page, "Undo").click();
    await row(page, "line").click();
    await makeLineAbsolute(page);
    await expect(note(page)).toBeVisible();
    await button(page, "Dashboards").click();
    await expect(note(page)).toHaveCount(0);
  });
});
