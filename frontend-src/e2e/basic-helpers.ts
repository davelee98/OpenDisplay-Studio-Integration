import type { Page } from "@playwright/test";
import { showStep } from "./helpers";

/** Helpers shared by the specs that fill the regions of a basic dashboard. */

export const slots = (page: Page) => page.locator("ods-region-layer .slot");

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
