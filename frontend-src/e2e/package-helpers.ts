import { expect, type Locator, type Page } from "@playwright/test";
import type { MockUpload } from "../src/dev-package-uploads";
import { openGallery } from "./helpers";

/** The packages of the user in Settings. A file of the harness holds JSON and no ZIP. */

export const REVIEW = "opendisplay_studio/review_widget_package";
export const INSTALL = "opendisplay_studio/install_widget_package";
export const REMOVE = "opendisplay_studio/remove_widget_package";
export const LIST = "opendisplay_studio/list_widgets";

/** A small picture of a card, as an author may put one into a package. */
const PICTURE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160">' +
      '<rect width="240" height="160" fill="white"/>' +
      '<circle cx="120" cy="70" r="42" fill="none" stroke="black" stroke-width="8"/>' +
      '<rect x="60" y="130" width="120" height="10" fill="black"/></svg>'
  );

export const WASHING: MockUpload = {
  id: "washing-machine",
  name: "Washing machine",
  version: "1.1.0",
  author: "Jane Doe",
  description: "Shows how long the washing machine still needs.",
  preview: PICTURE,
};

export const washing = (changes: Partial<MockUpload> = {}): MockUpload => ({
  ...WASHING,
  ...changes,
});

export const fileOf = (upload: MockUpload, name = "washing-machine.zip") => ({
  name,
  mimeType: "application/zip",
  buffer: Buffer.from(JSON.stringify(upload)),
});

export const openPackages = async (page: Page) => {
  await openGallery(page);
  await page.getByRole("button", { name: "Open settings" }).click();
  await page.locator('ods-settings [data-tab="widgets"]').click();
};

export const choose = (
  page: Page,
  file: ReturnType<typeof fileOf> | Array<ReturnType<typeof fileOf>>
) => page.locator("ods-settings-widgets input[type=file]").setInputFiles(file);

export const packageDialog = (page: Page): Locator =>
  page.locator("ods-package-dialog");

export const press = (page: Page, name: string) =>
  packageDialog(page).getByRole("button", { name, exact: true }).click();

export const card = (page: Page, id: string): Locator =>
  page.locator(`ods-settings-widgets li[data-widget="${id}"]`);

export const result = (page: Page): Locator =>
  page.locator("ods-settings-widgets .result");

export const install = async (page: Page, upload: MockUpload) => {
  await choose(page, fileOf(upload));
  await packageDialog(page).locator("footer ha-button").last().click();
  await expect(packageDialog(page)).toHaveCount(0);
};
