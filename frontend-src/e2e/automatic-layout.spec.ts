import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  finishCommands,
  holdRowOverRoot,
  lastCall,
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
    {
      ...box("row", "Row", { display: "flex" }),
      x: 100,
      y: 100,
      width: 200,
      height: 60,
      children: [
        box("wide", "Wide", { w: 200 }),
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

test("an element taken out of its container leaves the rules of the container behind", async ({
  page,
}) => {
  const sentItems = async (): Promise<StudioItem[]> => {
    const call = (await lastCall(page, PREVIEW)) as { dashboard: Dashboard };
    return call.dashboard.items;
  };

  await holdRowOverRoot(page, "wide");
  await page.mouse.up();

  await expect.poll(async () => (await sentItems()).length).toBe(2);
  const items = await sentItems();
  const wide = items.find((item) => item.id === "wide");
  const container = items.find((item) => item.id === "row");
  expect(wide).toBeDefined();
  expect(wide).not.toHaveProperty("layoutRules");
  expect(container?.layoutRules).toEqual({ display: "flex" });
});
