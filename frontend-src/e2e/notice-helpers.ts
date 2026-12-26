import { expect, type Page } from "@playwright/test";
import { callCount, lastCall, openDashboard, openGallery } from "./helpers";

/**
 * Helpers for the specs in which an Inklet comes in a new version while a dashboard is open.
 * Version 2.0.0 of Notice calls its option Headline, which was Message before.
 */

export const MIGRATE = "opendisplay_studio/migrate_widgets";
export const PREVIEW = "opendisplay_studio/compose_preview";
export const DEVICES = "opendisplay_studio/list_devices";
export const UPDATE = "opendisplay_studio/update_dashboard";

export const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
export const tab = (page: Page, name: "Design" | "YAML") =>
  page
    .getByRole("navigation", { name: "Dashboard view" })
    .getByRole("button", { name, exact: true });
export const undo = (page: Page) => button(page, "Undo");
export const redo = (page: Page) => button(page, "Redo");
export const save = (page: Page) => button(page, "Save");
export const message = (page: Page) =>
  page.getByLabel("Message", { exact: true });
export const headline = (page: Page) =>
  page.getByLabel("Headline", { exact: true });
export const yaml = (page: Page) =>
  page.getByRole("textbox", { name: "Dashboard YAML" });
export const row = (page: Page, name: string) =>
  page.locator(".layer-row").filter({ hasText: name });

export const notConverted = (page: Page) =>
  page.getByText("You can change its settings once it is converted.");

export const uninstall = (page: Page) =>
  page.evaluate(() => {
    window.__ODS_E2E__.uninstallPackage("notice");
    window.__ODS_E2E__.uninstallPackage("notice-2");
  });

export const install = (page: Page, name: "notice" | "notice-2") =>
  page.evaluate(
    (packageName) => window.__ODS_E2E__.installPackage(packageName),
    name
  );

export const reload = async (page: Page) => {
  const type = "opendisplay_studio/reload_widgets";
  const before = await callCount(page, type);
  // An Inklet that is not installed offers it too.
  await button(page, "Reload widgets").first().click();
  await expect.poll(() => callCount(page, type)).toBe(before + 1);
};

export const reloadFromSettings = async (page: Page) => {
  await button(page, "Open settings").click();
  await page.getByRole("tab", { name: "Widgets" }).click();
  await reload(page);
  await button(page, "Back to dashboards").click();
};

/** Puts the new version in place while the editor is open. */
export const update = async (page: Page) => {
  await install(page, "notice-2");
  await reload(page);
};

/** Stores a notice of version 1.0.0 in a container of the kitchen, and opens it. */
export const openStored = async (page: Page, text: string) => {
  await page.evaluate((stored) => {
    const state = { locked: false, hidden: false };
    window.__ODS_E2E__.saveElsewhere("demo", {
      items: [
        {
          ...state,
          id: "box",
          name: "Box",
          kind: "container",
          x: 100,
          y: 50,
          width: 400,
          height: 300,
          grouped: false,
          background: null,
          children: [
            {
              ...state,
              id: "notice",
              name: "Hall notice",
              kind: "widget",
              widget: {
                type: "notice",
                version: "1.0.0",
                sources: {},
                options: { message: stored },
              },
              frame: { x: 20, y: 20, width: 200, height: 100 },
              layout: { padding: 0 },
            },
          ],
        },
      ],
    });
  }, text);
  await reloadFromSettings(page);
  await openDashboard(page, "Kitchen display");
  await row(page, "Hall notice").click();
};

export const openWithNotice = async (page: Page, text = "Door open") => {
  await openGallery(page);
  await install(page, "notice");
  await openStored(page, text);
  await expect(message(page)).toHaveValue(text);
};

/** The widgets in a dashboard as JSON, at any depth. */
export const noticesIn = (dashboard: unknown): unknown[] => {
  const found: unknown[] = [];
  JSON.stringify(dashboard, (_key, value: unknown) => {
    if (typeof value === "object" && value !== null && "options" in value) {
      found.push(value);
    }
    return value;
  });
  return found;
};

export const version2 = (text: string) => ({
  type: "notice",
  version: "2.0.0",
  sources: {},
  options: { headline: text },
});

/** What the editor has now, as it asks for the next picture of it. */
export const openNotices = async (page: Page) =>
  noticesIn((await lastCall(page, PREVIEW))?.dashboard);

export const storedNotices = async (page: Page) =>
  noticesIn(
    (await page.evaluate(() => window.__ODS_E2E__.dashboards())).find(
      ({ id }) => id === "demo"
    )
  );

export const saveAll = async (page: Page) => {
  await save(page).click();
  await expect(save(page)).toBeDisabled();
};
