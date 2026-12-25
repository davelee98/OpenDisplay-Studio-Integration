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

for (const language of ["en", "de", "pl"]) {
  for (const [editor, open] of [
    ["Advanced", openAdvanced],
    ["Basic", openBasic],
  ] as const) {
    test(`the ${editor} toolbar fits: ${language}`, async ({ page }) => {
      await open(page, language);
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
