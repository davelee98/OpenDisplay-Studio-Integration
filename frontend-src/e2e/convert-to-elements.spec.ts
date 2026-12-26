import { expect, test, type Page } from "@playwright/test";
import {
  callCount,
  finishCommands,
  lastCall,
  onCommand,
  openDashboard,
  openGallery,
  openWithWidgets,
  showStep,
} from "./helpers";
import {
  board,
  button,
  container,
  expectNothingChanged,
  items,
  outline,
  placeOf,
  row,
  text,
} from "./layout-helpers";
import type { Dashboard, StudioItem, WidgetItem } from "../src/types";

/** An Inklet becomes a group of the elements that it draws now, once the user agrees. */

const CONVERT = "opendisplay_studio/convert_widget";
const PREVIEW = "opendisplay_studio/compose_preview";

const sensorCard = (
  id: string,
  name: string,
  overrides: Partial<WidgetItem> = {}
): StudioItem => ({
  id,
  name,
  kind: "widget",
  locked: false,
  hidden: false,
  widget: {
    type: "sensor-card",
    version: "1.0.0",
    sources: { entities: [{ id: "sensor.living_room_temperature" }] },
    options: { title: "Living room" },
    fallbackSize: { width: 160, height: 80 },
  },
  layout: { padding: 0 },
  frame: { x: 20, y: 20, width: 160, height: 80 },
  ...overrides,
});

const withoutSources = sensorCard("empty", "Empty", {
  frame: { x: 200, y: 20, width: 160, height: 80 },
});
if (withoutSources.kind === "widget") withoutSources.widget.sources = {};

const missingPackage = sensorCard("missing", "Missing", {
  frame: { x: 200, y: 110, width: 160, height: 40 },
});
if (missingPackage.kind === "widget") missingPackage.widget.type = "gone";

/** Its value is read again, and with it a new picture is drawn. */
const reading: StudioItem = {
  ...text("reading", "Reading"),
  expressions: { value: "{{ states('sensor.kitchen_temperature') }}" },
};

const advanced = board("Advanced", [
  sensorCard("living", "Living room"),
  withoutSources,
  missingPackage,
  reading,
  container("row", "Row", 200, { display: "flex", gap: 8, padding: 0 }, [
    text("label", "Label"),
    sensorCard("arranged", "Arranged", {
      locked: true,
      layoutRules: { w: 100, h: 40 },
    }),
  ]),
]);

const dialog = (page: Page) =>
  page.locator("ods-confirm-dialog").getByRole("dialog");
const entry = (page: Page) =>
  page.getByRole("menuitem", { name: "Convert to elements…" });

const convert = async (page: Page, id: string): Promise<void> => {
  await row(page, id).click({ button: "right" });
  await entry(page).click();
};

const undoCount = async (page: Page): Promise<number> => {
  let steps = 0;
  while (await button(page, "Undo").isEnabled()) {
    await button(page, "Undo").click();
    steps += 1;
  }
  return steps;
};

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 1100 });
  await page.addInitScript(
    (dashboards: Dashboard[]) => {
      window.__ODS_PROMO__ = { dashboards };
    },
    [advanced]
  );
  await openGallery(page);
  await openDashboard(page, advanced.name);
});

test("an Inklet becomes a group in one step, and one undo brings it back", async ({
  page,
}) => {
  const before = await items(page);
  const place = await placeOf(outline(page, "living"));
  await outline(page, "living").click({ button: "right" });
  await entry(page).click();

  await expect(dialog(page).getByRole("heading")).toHaveText(
    "Convert “Living room” to elements?"
  );
  await expect(dialog(page)).toContainText(
    "It becomes a group of 3 elements that you can edit one by one. " +
      "They show the values of now and no longer change. You can undo this."
  );
  await expectNothingChanged(page);
  await button(page, "Convert").click();

  await expect(dialog(page)).toHaveCount(0);
  await expect(row(page, "living")).toHaveClass(/active/);
  await expect(outline(page, "living")).toHaveClass(/selected/);
  expect(await placeOf(outline(page, "living"))).toEqual(place);
  const [group, ...others] = await items(page);
  expect(group).toMatchObject({
    id: "living",
    name: "Living room",
    kind: "container",
    grouped: true,
    children: [
      { kind: "primitive" },
      { kind: "primitive" },
      { name: "21.4 °C" },
    ],
  });
  expect(others).toEqual(before.slice(1));

  // Its sources and options are back too.
  expect(await undoCount(page)).toBe(1);
  expect(await items(page)).toEqual(before);
  await button(page, "Redo").click();
  expect((await items(page))[0].kind).toBe("container");
});

test("Cancel and Escape change nothing", async ({ page }) => {
  const before = await items(page);
  for (const leave of [
    () => button(page, "Cancel").click(),
    () => page.keyboard.press("Escape"),
  ]) {
    await convert(page, "living");
    await expect(dialog(page)).toBeVisible();
    await leave();
    await expect(dialog(page)).toHaveCount(0);
    await expectNothingChanged(page);
  }
  expect(await items(page)).toEqual(before);
});

test("it is offered for an Inklet that shows something", async ({ page }) => {
  await row(page, "label").click({ button: "right" });
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(entry(page)).toHaveCount(0);
  await page.keyboard.press("Escape");

  // Example data and a placeholder are not values of the user.
  for (const id of ["empty", "missing"]) {
    await row(page, id).click({ button: "right" });
    await expect(entry(page)).toBeDisabled();
    await page.keyboard.press("Escape");
  }
});

test("a basic dashboard has no such entry", async ({ page }) => {
  await openWithWidgets(page, "A");
  await showStep(page, "Widgets");
  await page
    .locator("ods-region-layer .slot:not(.empty)")
    .click({ button: "right" });
  await expect(entry(page)).toHaveCount(0);
});

test("one that is locked and arranged keeps its place and its lock", async ({
  page,
}) => {
  const place = await placeOf(outline(page, "arranged"));
  await convert(page, "arranged");
  await button(page, "Convert").click();
  await expect(dialog(page)).toHaveCount(0);
  const container = (await items(page)).find(({ id }) => id === "row");
  expect(container).toMatchObject({
    children: [
      { id: "label" },
      { id: "arranged", grouped: true, locked: true, layoutRules: { w: 100 } },
    ],
  });
  await expect.poll(() => placeOf(outline(page, "arranged"))).toEqual(place);
  expect(await lastCall(page, CONVERT)).toMatchObject({
    item_id: "arranged",
    language: "en",
  });
});

test("an answer about a dashboard that has changed since is ignored", async ({
  page,
}) => {
  await onCommand(page, CONVERT, "wait");
  await convert(page, "living");
  await row(page, "label").click();
  await page.keyboard.press("Control+d");
  await finishCommands(page, CONVERT);
  await expect.poll(() => callCount(page, CONVERT)).toBe(1);
  await expect(dialog(page)).toHaveCount(0);
  expect((await items(page))[0].kind).toBe("widget");
});

test("a change under the question is kept, and nothing is converted", async ({
  page,
}) => {
  await convert(page, "living");
  await expect(dialog(page)).toBeVisible();
  // The user cannot reach the editor behind the dialog. A paste that was asked for before can.
  await page.locator("ods-structure").evaluate((tree) => {
    const detail = { id: "duplicate", itemId: "reading" };
    tree.dispatchEvent(
      new CustomEvent("command", { detail, bubbles: true, composed: true })
    );
  });
  await button(page, "Convert").click();

  await expect(
    page.getByText("The dashboard has changed meanwhile, so “Living room”")
  ).toBeVisible();
  const [first, ...others] = await items(page);
  expect(first.kind).toBe("widget");
  expect(others).toHaveLength(advanced.items.length);
  expect(await undoCount(page)).toBe(1);
});

test("a reason why it cannot be done stays until it is closed", async ({
  page,
}) => {
  await onCommand(page, CONVERT, {
    code: "too_many_elements",
    translation_placeholders: { name: "Living room", count: 423, room: 180 },
  });
  await convert(page, "living");
  const reason = page.getByText(
    "“Living room” has 423 elements. This dashboard has room for 180."
  );
  await expect(reason).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await expectNothingChanged(page);
  const pictures = await callCount(page, PREVIEW);
  await page.evaluate(() =>
    window.__ODS_E2E__.setState("sensor.kitchen_temperature", "23.0")
  );
  await expect.poll(() => callCount(page, PREVIEW)).toBeGreaterThan(pictures);
  await expect(reason).toBeVisible();
  await button(page, "Dismiss alert").click();
  await expect(reason).toHaveCount(0);
});
