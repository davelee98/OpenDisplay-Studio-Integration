import { expect, type Page } from "@playwright/test";
import { openGallery } from "./helpers";

/** Helpers shared by the specs that fill the regions of a basic dashboard. */

export const showStep = (page: Page, step: "Layout" | "Widgets") =>
  page
    .locator("ods-basic-steps")
    .getByRole("button", { name: step, exact: true })
    .click();

export const slots = (page: Page) => page.locator("ods-region-layer .slot");

/** A basic dashboard of two by two regions with a widget in the ones given by their letter. */
export const openWithWidgets = async (page: Page, letters: string) => {
  await openGallery(page);
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "New dashboard" });
  await dialog.getByRole("radio", { name: /Basic/ }).click();
  await dialog.getByRole("radio", { name: /Custom size/ }).click();
  await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Hall");
  await dialog.getByRole("button", { name: "Create dashboard" }).click();
  await showStep(page, "Widgets");
  for (const letter of letters) {
    await page
      .getByRole("button", { name: `Region ${letter}`, exact: true })
      .click();
    await page
      .locator("ods-library .catalog-item")
      .filter({ hasText: "Sensor card" })
      .click();
  }
  await expect(page.locator("ods-region-layer .slot:not(.empty)")).toHaveCount(
    letters.length
  );
  await showStep(page, "Layout");
};

export const undo = (page: Page) => page.getByRole("button", { name: /^Undo/ });

/** The name of the widget in each region, in the order of the letters; "" for an empty one. */
export const widgetsInRegions = async (page: Page): Promise<string[]> => {
  await showStep(page, "Widgets");
  const names: string[] = [];
  for (const slot of await slots(page).all()) {
    await slot.click();
    const label = slot.locator(".slot-label");
    names.push((await label.count()) > 0 ? await label.innerText() : "");
  }
  await showStep(page, "Layout");
  return names;
};

/** Somebody else saves the open dashboard, as it was when it was made. */
export const saveElsewhere = (page: Page) =>
  page.evaluate(() => {
    const { dashboards, saveElsewhere: saveChanges } = window.__ODS_E2E__;
    const hall = dashboards().find(({ name }) => name === "Hall");
    if (!hall) throw new Error("Hall is not stored");
    saveChanges(hall.id, { status: "ready" });
  });

export const conflictDialog = (page: Page) =>
  page.locator("ods-conflict-dialog");
