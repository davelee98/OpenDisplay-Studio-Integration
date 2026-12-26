import { expect, test, type Page } from "@playwright/test";
import { exportAs, importFile, openKitchen, openWithWidgets } from "./helpers";

/** The bar above the canvas in the space it has, with scrollbars that take room as on Windows. */

test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

const toolbar = (page: Page) => page.locator(".workspace-meta");

const overflow = (page: Page) =>
  toolbar(page).evaluate((bar) => ({
    sideways: Math.max(0, bar.scrollWidth - bar.clientWidth),
    down: Math.max(0, bar.scrollHeight - bar.clientHeight),
  }));

const openAdvanced = async (page: Page, language: string) => {
  await page.goto(`/?lang=${language}`);
  await page
    .getByRole("button", { name: /Kitchen display/ })
    .first()
    .click();
};

const openBasic = async (page: Page, language: string) => {
  await openWithWidgets(page, "");
  const { text } = await exportAs(page, "JSON");
  await page.goto(`/?lang=${language}`);
  await importFile(page, text);
};

for (const [editor, open] of [
  ["Advanced", openAdvanced],
  ["Basic", openBasic],
] as const) {
  test(`the ${editor} toolbar fits: de`, async ({ page }) => {
    await open(page, "de");
    await expect(toolbar(page)).toBeVisible();

    for (const width of [1920, 1440, 1366, 1280, 1184]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await overflow(page), `${width} px`).toEqual({
        sideways: 0,
        down: 0,
      });
    }
    await page.setViewportSize({ width: 360, height: 740 });
    expect((await overflow(page)).down).toBe(0);
  });
}

test("the toolbar of a phone scrolls to what has the focus", async ({
  page,
}) => {
  await openKitchen(page);
  await page.setViewportSize({ width: 360, height: 740 });
  const snap = page.getByRole("button", { name: /^Snap/ });
  await page.getByRole("button", { name: "Grid", exact: true }).focus();
  await page.keyboard.press("Tab");

  await expect(snap).toBeFocused();
  await expect(snap).toBeInViewport({ ratio: 1 });
});

test.describe("the arrange bar", () => {
  const bar = (page: Page) => page.locator(".arrange-bar");
  const last = (page: Page) =>
    bar(page).getByRole("button", { name: "Send to back" });

  /** How wide its buttons are, and how much of the bar cannot be seen. */
  const sizes = (page: Page) =>
    bar(page).evaluate((element) => ({
      button: element.querySelector("button")?.getBoundingClientRect().width,
      hidden: Math.max(0, element.scrollWidth - element.clientWidth),
      left: element.scrollLeft,
    }));

  test("sizes toolbar buttons for laptops and phones", async ({ page }) => {
    await openKitchen(page);

    await test.step("fits on a laptop, with smaller buttons where it has to", async () => {
      await page.setViewportSize({ width: 1440, height: 800 });
      expect(await sizes(page)).toMatchObject({ button: 30, hidden: 0 });

      await page.setViewportSize({ width: 1110, height: 800 });
      const { button = 0, hidden } = await sizes(page);
      expect(hidden).toBe(0);
      expect(button).toBeGreaterThanOrEqual(22);
      expect(button).toBeLessThan(30);
    });

    await test.step("keeps its buttons large on a phone", async () => {
      await page.setViewportSize({ width: 360, height: 740 });
      await expect.poll(async () => (await sizes(page)).button).toBe(30);
    });
  });

  test("scrolls with the wheel where it does not fit", async ({ page }) => {
    await openKitchen(page);
    await page.setViewportSize({ width: 1024, height: 800 });
    expect((await sizes(page)).button).toBe(22);
    await expect(last(page)).not.toBeInViewport({ ratio: 1 });

    await bar(page).hover();
    await page.mouse.wheel(0, 600);

    await expect(last(page)).toBeInViewport({ ratio: 1 });
  });
});
