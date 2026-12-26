import { expect, test, type Page } from "@playwright/test";
import { openDashboard, openGallery, withoutRandomUuid } from "./helpers";
import {
  board,
  button,
  container,
  items,
  outline,
  placeOf,
  pointAt,
  row,
  text,
} from "./layout-helpers";
import type { ContainerItem, StudioItem } from "../src/types";

/** Containers with the full width or height of the display, which follow it by themselves. */

const WHITE = { fill: "white", outline: "black", width: 1, radius: 0 };
const half = (id: string, name: string): StudioItem =>
  container(id, name, 0, { display: "flex", w: "50%", h: 40 }, [], {
    background: WHITE,
  });
const page = (overrides: Partial<ContainerItem> = {}): ContainerItem =>
  container("page", "Page", 50, { display: "flex" }, [half("left", "Left")], {
    height: 200,
    background: WHITE,
    ...overrides,
  });
const BOTH = { fillsWidth: true, fillsHeight: true };
const cell = (number: number): StudioItem =>
  container(`cell-${number}`, `Cell ${number}`, 0, { h: 60, shrink: 0 }, [], {
    background: WHITE,
  });
const DASHBOARDS = [
  board("Long", [
    container(
      "list",
      "List",
      0,
      { display: "flex", direction: "column" },
      [1, 2, 3, 4].map(cell),
      { ...BOTH, x: 0, width: 400, height: 300, background: WHITE }
    ),
  ]),
  board("Plain", [page()]),
  board("Bar", [
    container("under", "Under", 200, undefined, [], {
      width: 200,
      height: 90,
      background: WHITE,
    }),
    container("bar", "Bar", 40, undefined, [text("title", "Title")], {
      fillsWidth: true,
      x: 0,
      width: 400,
      height: 30,
      background: WHITE,
    }),
  ]),
  board("Full", [
    page({ ...BOTH, x: 0, y: 0, width: 400, height: 300, name: "Whole" }),
    text("above", "Above"),
  ]),
];

const field = (target: Page, name: string) =>
  target
    .locator("ods-inspector .field-grid ods-property-field")
    .getByLabel(name, { exact: true });
const fullWidth = (target: Page) =>
  target.getByRole("switch", { name: "Full width", exact: true });
const fullHeight = (target: Page) =>
  target.getByRole("switch", { name: "Full height", exact: true });
const frameOf = async (target: Page, id: string): Promise<number[]> => {
  const item = (await items(target)).find((entry) => entry.id === id);
  if (item?.kind !== "container") throw new Error(`No container ${id}`);
  return [item.x, item.y, item.width, item.height];
};
const badge = (target: Page) => target.locator("ods-canvas .full-size");
const handles = (target: Page) =>
  target
    .locator("[data-resize-handle]")
    .evaluateAll((all) =>
      all.map((one) => (one as HTMLElement).dataset.resizeHandle)
    );
const undoOnce = async (target: Page) => {
  await button(target, "Undo").click();
  await expect(button(target, "Undo")).toBeDisabled();
};

const drag = async (
  target: Page,
  from: [number, number],
  to: [number, number]
) => {
  await pointAt(target, ...from);
  await target.mouse.down();
  await pointAt(target, ...to);
  await target.mouse.up();
};

/** Asks for another size of the open dashboard in its settings. */
const askForSize = async (target: Page, width: number, height: number) => {
  await target
    .locator("ods-header")
    .getByRole("button", { name: "Dashboard settings" })
    .click();
  const dialog = target.getByRole("dialog", { name: "Dashboard settings" });
  await dialog.getByRole("radio", { name: /Custom size/ }).click();
  await dialog.getByRole("spinbutton", { name: "Width" }).fill(String(width));
  await dialog.getByRole("spinbutton", { name: "Height" }).fill(String(height));
  await dialog.getByRole("button", { name: "Apply", exact: true }).click();
};
/** The same where there is nothing to tell, so that it is done at once. */
const resizeDisplay = async (target: Page, width: number, height: number) => {
  await askForSize(target, width, height);
  await expect(target.getByRole("dialog")).toHaveCount(0);
};

test.beforeEach(async ({ page: target }) => {
  await withoutRandomUuid(target);
  await target.addInitScript((dashboards) => {
    window.__ODS_PROMO__ = { dashboards };
  }, DASHBOARDS);
  await openGallery(target);
});

test("the switches make a container as large as the display, each in one step", async ({
  page: target,
}) => {
  await openDashboard(target, "Plain");
  await row(target, "page").click();
  await expect(fullWidth(target)).not.toBeChecked();
  expect(await handles(target)).toHaveLength(8);

  await fullWidth(target).click();
  await expect(fullWidth(target)).toBeChecked();
  expect(await placeOf(outline(target, "page"))).toEqual([0, 50, 400, 200]);
  expect(await handles(target)).toEqual(["n", "s"]);
  await expect(badge(target)).toHaveCount(0);
  for (const name of ["X", "Width"]) {
    await expect(field(target, name)).toHaveAttribute("readonly");
  }
  for (const name of ["Y", "Height"]) {
    await expect(field(target, name)).not.toHaveAttribute("readonly");
  }

  await fullHeight(target).click();
  expect(await placeOf(outline(target, "page"))).toEqual([0, 0, 400, 300]);
  expect(await handles(target)).toEqual([]);
  await expect(badge(target)).toHaveAttribute("title", /turn off Full width/);
  // The element with 50 % is half as wide as the display once that is drawn.
  await expect
    .poll(async () => (await placeOf(outline(target, "left"))).slice(0, 3))
    .toEqual([0, 0, 200]);

  await button(target, "Undo").click();
  await expect(fullHeight(target)).not.toBeChecked();
  expect(await frameOf(target, "page")).toEqual([0, 50, 400, 200]);
  await undoOnce(target);
  expect(await frameOf(target, "page")).toEqual([40, 50, 300, 200]);
});

test("turning a switch off keeps the size", async ({ page: target }) => {
  await openDashboard(target, "Full");
  await row(target, "page").click();

  await fullWidth(target).click();

  const [whole] = await items(target);
  expect(whole).not.toHaveProperty("fillsWidth");
  expect(whole).toMatchObject({ x: 0, width: 400, fillsHeight: true });
});

test("a full container stays where it is, and a full width moves up and down", async ({
  page: target,
}) => {
  await openDashboard(target, "Full");
  await drag(target, [300, 200], [340, 260]);
  await expect(row(target, "page")).toHaveAttribute("aria-selected", "true");
  await target.keyboard.press("ArrowRight");
  await expect(button(target, "Undo")).toBeDisabled();
  await expect(button(target, "Save")).toBeDisabled();

  await button(target, "Dashboards").click();
  await openDashboard(target, "Bar");
  // Sideways nothing happens, which is no undo step either.
  await drag(target, [300, 55], [350, 55]);
  await expect(button(target, "Undo")).toBeDisabled();
  await expect(button(target, "Save")).toBeDisabled();

  // Over another container it still stays directly on the display.
  await drag(target, [150, 55], [120, 245]);
  const [under, bar] = await items(target);
  expect(under).toMatchObject({ children: [] });
  expect(bar).toMatchObject({ x: 0, width: 400, fillsWidth: true });
  expect((bar as ContainerItem).y).toBeGreaterThan(200);
  await undoOnce(target);
});

test("follows another size, a turned display and the outer padding", async ({
  page: target,
}) => {
  await openDashboard(target, "Full");

  // The review of what does not fit names nothing, so it is not shown.
  await resizeDisplay(target, 200, 100);
  expect(await frameOf(target, "page")).toEqual([0, 0, 200, 100]);
  await undoOnce(target);
  expect(await frameOf(target, "page")).toEqual([0, 0, 400, 300]);

  await resizeDisplay(target, 300, 400);
  expect(await frameOf(target, "page")).toEqual([0, 0, 300, 400]);
  await undoOnce(target);

  const padding = target
    .locator("ods-inspector")
    .getByLabel("Outer padding", { exact: true });
  await padding.fill("20");
  await padding.press("Enter");
  expect(await frameOf(target, "page")).toEqual([20, 20, 360, 260]);
});

test("names what a smaller display leaves outside in a full container", async ({
  page: target,
}) => {
  await openDashboard(target, "Long");

  await askForSize(target, 296, 128);

  const dialog = target.getByRole("dialog", { name: "On the new display" });
  await expect(dialog.getByRole("listitem")).toHaveText(["Cell 3", "Cell 4"]);
  expect(await frameOf(target, "list")).toEqual([0, 0, 400, 300]);
  await dialog.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(await frameOf(target, "list")).toEqual([0, 0, 296, 128]);
  await undoOnce(target);
});

test("trying another display draws it as large as that and changes nothing", async ({
  page: target,
}) => {
  await openDashboard(target, "Full");
  await button(target, "Try another display").click();
  const dialog = target.getByRole("dialog", { name: "Try on another display" });
  await dialog.getByRole("radio", { name: /From device/ }).click();
  await dialog
    .getByRole("combobox", { name: "Device" })
    .selectOption("kitchen");

  await expect
    .poll(() =>
      target.evaluate(
        () =>
          window.__ODS_E2E__
            .calls()
            .findLast(({ type }) => type.endsWith("/preview_sending"))
            ?.dashboard
      )
    )
    .toMatchObject({
      display: { width: 296, height: 128 },
      items: [{ x: 0, y: 0, width: 296, height: 128 }, { id: "above" }],
    });
  await dialog.locator("footer").getByRole("button", { name: "Close" }).click();
  expect(await frameOf(target, "page")).toEqual([0, 0, 400, 300]);
  await expect(button(target, "Undo")).toBeDisabled();
});

test("only a container directly on the display that is no group has the switches", async ({
  page: target,
}) => {
  await openDashboard(target, "Full");
  await row(target, "left").click();
  await expect(fullWidth(target)).toHaveCount(0);
  await row(target, "above").click();
  await expect(fullWidth(target)).toHaveCount(0);

  await button(target, "Dashboards").click();
  await openDashboard(target, "Bar");
  await row(target, "bar").click();
  await expect(fullWidth(target)).toBeChecked();
  await target.keyboard.press("Control+g");
  await expect(fullWidth(target)).toHaveCount(0);
  const [, bar] = await items(target);
  expect(bar).toMatchObject({ grouped: true, x: 0, y: 40, width: 400 });
  expect(bar).not.toHaveProperty("fillsWidth");
  await undoOnce(target);
  await expect(fullWidth(target)).toBeChecked();
});

for (const [language, width, height, help] of [
  ["en", "Full width", "Full height", "Follows the display"],
  ["de", "Ganze Breite", "Ganze Höhe", "Passt sich an"],
  ["pl", "Cała szerokość", "Cała wysokość", "Dopasowuje się"],
]) {
  test(`the switches fit in the narrowest panel: ${language}`, async ({
    page: target,
  }) => {
    await target.goto(`/?lang=${language}`);
    await target
      .locator(".dashboard-card", { hasText: "Full" })
      .first()
      .click();
    await row(target, "page").click();
    const edge = await target.locator(".inspector").boundingBox();
    if (!edge) throw new Error("The panel is not visible");
    const from = { clientX: edge.x, clientY: 300, pointerId: 1, buttons: 1 };
    // Farther to the right than the panel can get narrower.
    const to = { ...from, clientX: edge.x + 200 };
    await target
      .locator("ods-inspector [role=separator][aria-orientation=vertical]")
      .dispatchEvent("pointerdown", from);
    await target.locator("body").dispatchEvent("pointermove", to);
    await target.locator("body").dispatchEvent("pointerup", to);
    await expect(target.locator(".inspector")).toHaveCSS("width", "340px");
    const switches = [width, height].map((name) =>
      target.getByRole("switch", { name, exact: true })
    );
    const panel = await target.locator(".inspector").boundingBox();
    for (const one of switches) {
      await expect(one).toBeChecked();
      const box = await one.boundingBox();
      if (!panel || !box) throw new Error("The switch is not visible");
      expect(box.x + box.width).toBeLessThan(panel.x + panel.width);
    }
    await expect(target.getByText(help)).toBeVisible();
    const overflow = await target
      .locator("ods-inspector")
      .evaluate((inspector) =>
        [
          ...(inspector.shadowRoot?.querySelectorAll(".section-body") ?? []),
        ].map((body) => body.scrollWidth - body.clientWidth)
      );
    expect(Math.max(...overflow)).toBe(0);
  });
}
