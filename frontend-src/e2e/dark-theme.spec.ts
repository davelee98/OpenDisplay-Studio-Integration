import { expect, test, type Page } from "@playwright/test";
import { openKitchen } from "./helpers";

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
  await page.evaluate((theme) => {
    for (const [name, value] of Object.entries(theme)) {
      document.documentElement.style.setProperty(name, value);
    }
  }, DARK);
};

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

test("the frame and its handles have the colors of the theme", async ({
  page,
}) => {
  await openInTheDark(page);
  await page.locator('.selection[data-item-id="temperature"]').click();
  const frame = page.locator(".selection.selected");
  const handle = frame.locator('[data-resize-handle="nw"]');

  await expect(frame).toHaveCSS("border-color", "rgb(0, 154, 199)");
  await expect(frame).toHaveCSS("box-shadow", /rgb\(28, 28, 28\)/);
  await expect(handle).toHaveCSS("border-color", "rgb(0, 154, 199)");
  await expect(handle).toHaveCSS("background-color", "rgb(28, 28, 28)");
});
