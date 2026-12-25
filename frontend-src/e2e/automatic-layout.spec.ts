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
import type { ContainerItem, Dashboard } from "../src/types";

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

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    (stored) => {
      window.__ODS_PROMO__ = { dashboards: stored };
    },
    [dashboard, sensors]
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

test("arranged elements stay read-only across the tree, keyboard and canvas", async ({
  page,
}) => {
  const wide = outline(page, "wide");
  await wide.click();
  const before = await callCount(page, PREVIEW);
  await expect(page.getByText(NOTICE)).toBeVisible();
  await expect(
    page.locator(".resize-handle, .properties input[data-field=x]")
  ).toHaveCount(0);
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
  const button = (page: Page, name: string) =>
    page.getByRole("button", { name, exact: true });
  const dialog = (page: Page) => page.locator("ods-confirm-dialog");
  const storedItems = async (page: Page) =>
    parse((await exportAs(page, "YAML")).text).dashboard.items;
  const commit = async (input: Locator, value: string) => {
    await input.fill(value);
    await input.press("Enter");
  };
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
    await expect(choice(page, "Layout", "Grid")).toHaveAttribute(
      "aria-pressed",
      "true"
    );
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
    await expect(choice(page, "Layout", "Grid")).toBeFocused();
    await expect(rules(page).getByText("Set in YAML")).toHaveCount(0);
    expect(await storedItems(page)).toEqual([
      withRules({ display: "grid", columns: 2, gap: 4, padding: 8 }),
    ]);
  });

  test("another layout asks before it drops custom settings", async ({
    page,
  }) => {
    await choice(page, "Layout", "Row").click();
    await expect(dialog(page).getByRole("listitem")).toHaveText([
      "Sensors: Columns 2fr 1fr",
      "Sensors: Rows 1fr 2fr",
    ]);
    await dialog(page).getByRole("button", { name: "Cancel" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(choice(page, "Layout", "Grid")).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await expect(button(page, "Undo")).toBeDisabled();

    await choice(page, "Layout", "Row").click();
    await dialog(page).getByRole("button", { name: "Change layout" }).click();
    await expect(choice(page, "Layout", "Row")).toHaveAttribute(
      "aria-pressed",
      "true"
    );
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
    await choice(page, "Layout", "Column").click();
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
    await expect(choice(page, "Layout", "Row")).toBeDisabled();
    await expect(button(page, "Use 2 equal columns")).toBeDisabled();
    await expect(button(page, "Remove Rows")).toBeDisabled();
  });

  test("an arranged element has no layout to change yet", async ({ page }) => {
    await row(page, "cell").click();
    await expect(page.getByText(NOTICE)).toBeVisible();
    await expect(rules(page)).toHaveCount(0);
  });
});
