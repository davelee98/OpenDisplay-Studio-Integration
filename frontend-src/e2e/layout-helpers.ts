import { parse } from "yaml";
import { expect, type Locator, type Page } from "@playwright/test";
import { exportAs } from "./helpers";
import type { ContainerItem, Dashboard, StudioItem } from "../src/types";

/** Helpers shared by the specs that change elements of automatic layouts on the canvas. */

export const PREVIEW = "opendisplay_studio/compose_preview";
export const LATE = "The picture is still being drawn. Try again in a moment.";
export const FAILED =
  "Nobody knows where the elements are until the picture can be drawn again.";
export const DISPLAY = { width: 400, height: 300 };

export const outline = (page: Page, id: string): Locator =>
  page.locator(`.selection[data-item-id="${id}"]`);
export const row = (page: Page, id: string): Locator =>
  page.locator(`.layer-row[data-item-id="${id}"]`);
export const button = (page: Page, name: string): Locator =>
  page.getByRole("button", { name, exact: true });
export const status = (page: Page): Locator =>
  page.locator("ods-canvas .only-spoken");

/** Where something is on the display: left, top, width and height. */
export const placeOf = (element: Locator): Promise<number[]> =>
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

export const items = async (page: Page): Promise<StudioItem[]> =>
  parse((await exportAs(page, "YAML")).text).dashboard.items;
export const childrenOf = async (
  page: Page,
  id: string
): Promise<StudioItem[]> => {
  const pending = await items(page);
  for (const item of pending) {
    if (item.kind !== "container") continue;
    if (item.id === id) return item.children;
    pending.push(...item.children);
  }
  throw new Error(`No container ${id}`);
};
export const namesOf = async (page: Page, id: string): Promise<string[]> =>
  (await childrenOf(page, id)).map((item) => item.name);

/** Moves the pointer to a point of the display. */
export const pointAt = async (
  page: Page,
  x: number,
  y: number
): Promise<void> => {
  const canvas = await page.locator(".canvas").boundingBox();
  if (!canvas) throw new Error("The canvas is not visible");
  await page.mouse.move(
    canvas.x + (x / DISPLAY.width) * canvas.width,
    canvas.y + (y / DISPLAY.height) * canvas.height,
    { steps: 4 }
  );
};

export const expectNothingChanged = async (page: Page): Promise<void> => {
  await expect(button(page, "Undo")).toBeDisabled();
  await expect(button(page, "Save")).toBeDisabled();
};

export const inklet = (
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

export const text = (id: string, name: string, rotation = 0): StudioItem => ({
  id,
  name,
  kind: "primitive",
  locked: false,
  hidden: false,
  primitive: { type: "text", value: name, x: 5, y: 5, size: 20, rotation },
});

export const container = (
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

export const board = (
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
