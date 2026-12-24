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

test.beforeEach(async ({ page }) => {
  await page.addInitScript((stored) => {
    window.__ODS_PROMO__ = { dashboards: [stored] };
  }, dashboard);
  await openGallery(page);
  await openDashboard(page, dashboard.name);
});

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

test("automatic geometry stays read-only across the tree, keyboard and canvas", async ({
  page,
}) => {
  const wide = outline(page, "wide");
  await wide.click();
  const before = await callCount(page, PREVIEW);
  await expect(
    page.getByText(/automatic layout, size and order/)
  ).toBeVisible();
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
  await expect(
    page.getByText(/automatic layout, size and order/)
  ).toBeVisible();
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
