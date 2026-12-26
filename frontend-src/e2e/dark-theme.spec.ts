import { expect, test, type Page } from "@playwright/test";
import { openKitchen, openWithWidgets, showStep } from "./helpers";

/** The editor with the colors that Home Assistant has in its dark theme. */

const DARK = {
  "--primary-color": "#009ac7",
  "--primary-background-color": "#111111",
  "--secondary-background-color": "#282828",
  "--card-background-color": "#1c1c1c",
  "--primary-text-color": "#e1e1e1",
  "--secondary-text-color": "#9b9b9b",
  "--divider-color": "rgba(225, 225, 225, 0.12)",
};
const AREAS = [
  "ods-header .topbar",
  "ods-library .toolbox",
  "ods-library .catalog-item",
  "ods-inspector .panel",
  "ods-canvas .workspace-meta",
  "ods-canvas .arrange-bar",
  "ods-canvas .canvas-stage",
  "ods-zoom-bar button",
];

const openInTheDark = async (page: Page) => {
  await openKitchen(page);
  await darken(page);
};

const darken = (page: Page) =>
  page.evaluate((theme) => {
    for (const [name, value] of Object.entries(theme)) {
      document.documentElement.style.setProperty(name, value);
    }
  }, DARK);

/** How light the background is that shows in an area, from 0 to 1. */
const lightnessOf = (page: Page, selector: string): Promise<number> =>
  page
    .locator(selector)
    .first()
    .evaluate((element) => {
      const parentOf = (one: Element): Element | null =>
        one.assignedSlot ??
        one.parentElement ??
        (one.getRootNode() as ShadowRoot).host ??
        null;
      let shown: Element | null = element;
      while (shown) {
        const [red, green, blue, alpha = 1] =
          getComputedStyle(shown)
            .backgroundColor.match(/[\d.]+/g)
            ?.map(Number) ?? [];
        if (alpha > 0.5) return Math.max(red, green, blue) / 255;
        shown = parentOf(shown);
      }
      return 1;
    });

test("no area of the workspace stays light", async ({ page }) => {
  await openInTheDark(page);
  for (const area of AREAS) {
    expect(await lightnessOf(page, area), area).toBeLessThan(0.3);
  }
});

/** How much lighter or darker a text is than what is behind it, from 0 to 1. */
const contrastOf = async (page: Page, selector: string): Promise<number> => {
  const color = await page
    .locator(selector)
    .first()
    .evaluate((element) => getComputedStyle(element).color);
  const lightness = Math.max(...color.match(/[\d.]+/g)!.map(Number)) / 255;
  return Math.abs(lightness - (await lightnessOf(page, selector)));
};

test("the letters of the regions can be read on a white display", async ({
  page,
}) => {
  await openWithWidgets(page, "");
  await darken(page);
  await expect(page.locator("ods-region-layer .letter")).toHaveCount(4);
  expect(
    await contrastOf(page, "ods-region-layer .outline .letter")
  ).toBeGreaterThan(0.6);

  await showStep(page, "Widgets");
  await page.locator("ods-region-layer .slot").first().click();
  await expect(page.locator("ods-region-layer .slot").first()).toHaveClass(
    /selected/
  );
  // What `color-mix` gives is told in shares of 1, and not of 255.
  const background = await page
    .locator("ods-region-layer .slot.selected")
    .evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(background).not.toMatch(/\/ 0\.\d+\)|rgba/);
});
