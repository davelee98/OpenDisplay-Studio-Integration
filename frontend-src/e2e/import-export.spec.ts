import { expect, test, type Page } from "@playwright/test";
import {
  expectFocusStaysIn,
  exportAs,
  finishCommands,
  holdRowOverRoot,
  importFile,
  lastCall,
  letGoOverRoot,
  rowIds,
  showEntities,
  skipEntities,
  libraryItem,
  onCommand,
  openDashboard,
  openKitchen,
  storedDashboardFile,
  withoutRandomUuid,
  fileWithAddresses,
  PHOTO_ADDRESS,
  watchRequests,
} from "./helpers";

/** Exporting a dashboard to a JSON file and importing a file into the open dashboard. */

interface DashboardFile {
  format: string;
  version: number;
  dashboard: {
    name: string;
    mode: string;
    language: string;
    display: Record<string, unknown>;
    items: Array<{ primitive?: Record<string, unknown> }>;
  };
}

test.beforeEach(async ({ page }) => {
  await withoutRandomUuid(page);
  await openKitchen(page);
});

const exportFile = async (page: Page): Promise<DashboardFile> => {
  const { name, text } = await exportAs(page, "JSON");
  expect(name).toBe("kitchen-display.json");
  return JSON.parse(text);
};

const kitchenWidget = (page: Page) =>
  page.locator('.selection[data-item-id="temperature"]');

const dialog = (page: Page) => page.locator("ods-import-dialog");

const sentItems = async (page: Page) => {
  const call = await lastCall(page, "opendisplay_studio/compose_preview");
  return (
    call as { dashboard: { items: Array<{ primitive?: { fill?: string } }> } }
  ).dashboard.items;
};

test("export downloads the design as a JSON file without what belongs to the device", async ({
  page,
}) => {
  const file = await exportFile(page);

  expect(file.format).toBe("opendisplay-studio-dashboard");
  expect(file.version).toBe(2);
  expect(file.dashboard).toMatchObject({ mode: "advanced", language: "en" });
  expect(file.dashboard.name).toBe("Kitchen display");
  expect(file.dashboard.display).not.toHaveProperty("deviceId");
  expect(file.dashboard.items.length).toBeGreaterThan(0);
});

test("importing a file asks first, then replaces the elements in one undo step", async ({
  page,
}) => {
  await libraryItem(page, "Circle").click();
  const exported = await exportFile(page);
  await page.getByRole("button", { name: "Undo" }).click();
  const layers = page.locator(".layer-row");
  const before = await layers.count();

  await importFile(page, JSON.stringify(exported));

  await expect(dialog(page)).toContainText("replaces the elements");
  await expect(dialog(page).locator("[data-source-color]")).toHaveCount(0);
  await showEntities(page);
  await skipEntities(page);
  await expect(dialog(page)).toHaveCount(0);
  await expect(layers).toHaveCount(before + 1);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(layers).toHaveCount(before);
});

test("an import into the open dashboard is saved like any other change", async ({
  page,
}) => {
  await libraryItem(page, "Circle").click();
  const exported = await exportFile(page);
  await page.getByRole("button", { name: "Undo" }).click();
  const save = page
    .locator("ods-header")
    .getByRole("button", { name: "Save", exact: true });
  const conflict = page.getByRole("dialog", {
    name: "There is a newer version",
  });
  const importAndSave = async () => {
    await importFile(page, JSON.stringify(exported));
    await showEntities(page);
    await skipEntities(page);
    await expect(dialog(page)).toHaveCount(0);
    await save.click();
  };

  await importAndSave();
  await expect(save).toBeDisabled();
  await expect(conflict).toHaveCount(0);

  await libraryItem(page, "Circle").click();
  await page.evaluate(() =>
    window.__ODS_E2E__.saveElsewhere("demo", { name: "Theirs" })
  );
  await importAndSave();
  await expect(conflict).toBeVisible();
});

test("cancelling the import changes nothing", async ({ page }) => {
  const exported = await exportFile(page);
  const before = await page.locator(".layer-row").count();

  await importFile(page, JSON.stringify(exported));
  await dialog(page).getByRole("button", { name: "Cancel" }).click();

  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator(".layer-row")).toHaveCount(before);
});

test("a file that is not JSON, or not a dashboard, is refused with a message", async ({
  page,
}) => {
  await importFile(page, "this is not json");
  await expect(page.getByText("The file is not a JSON file")).toBeVisible();

  await importFile(page, JSON.stringify({ hello: "world" }));
  await expect(page.getByText("This is not a dashboard file")).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
});

test("colors the dashboard's palette lacks are mapped, and the rest are kept", async ({
  page,
}) => {
  await libraryItem(page, "Rectangle").click();
  const exported = await exportFile(page);
  const rectangle = exported.dashboard.items.at(-1)?.primitive;
  if (!rectangle) throw new Error("The exported rectangle is missing");
  // Kitchen display is made for black, white and red; green is not one of them.
  rectangle.fill = "green";
  rectangle.outline = "black";

  await importFile(page, JSON.stringify(exported));

  const rows = dialog(page).locator("[data-source-color]");
  await expect(dialog(page)).toContainText("another set of colors");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toHaveAttribute("data-source-color", "green");

  // A picker in the dialog can be used, and Escape closes it and not the dialog.
  await rows.first().getByRole("button").first().click();
  const picker = dialog(page).locator("ods-popover");
  await expect(picker.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
  await expect(rows).toHaveCount(1);

  await showEntities(page);
  await skipEntities(page);
  await expect(dialog(page)).toHaveCount(0);

  // The preview is composed again a moment after the change.
  await expect
    .poll(async () => (await sentItems(page)).at(-1)?.primitive?.fill)
    .toBe("black");
});

test("a gray of the file has its name and its own picker", async ({ page }) => {
  await libraryItem(page, "Rectangle").click();
  const exported = await exportFile(page);
  const rectangle = exported.dashboard.items.at(-1)?.primitive;
  if (!rectangle) throw new Error("The exported rectangle is missing");
  rectangle.fill = "#555555";
  Object.assign(exported.dashboard.display, { palette: "grayscale16" });
  await importFile(page, JSON.stringify(exported));

  const row = dialog(page).locator("[data-source-color='#555555']");
  await expect(row).toContainText("Gray 5");
  await expect(
    row.getByRole("button", { name: "Replacement for Gray 5" })
  ).toBeVisible();
});

test("after a color is chosen, keys still do not reach the dashboard", async ({
  page,
}) => {
  await libraryItem(page, "Rectangle").click();
  const exported = await exportFile(page);
  const rectangle = exported.dashboard.items.at(-1)?.primitive;
  if (!rectangle) throw new Error("The exported rectangle is missing");
  rectangle.fill = "green";
  await page.getByRole("button", { name: "Undo" }).click();
  await kitchenWidget(page).click();
  await importFile(page, JSON.stringify(exported));
  const opener = dialog(page)
    .locator("[data-source-color]")
    .getByRole("button")
    .first();

  await opener.click();
  await dialog(page)
    .locator("ods-color-picker")
    .getByRole("button")
    .first()
    .click();
  await expect(dialog(page).locator("ods-popover")).toHaveCount(0);
  await expect(opener).toBeFocused();

  // The focus also falls out of the dialog when the button that has it is disabled.
  await opener.evaluate((button: HTMLElement) => button.blur());
  for (const key of ["Delete", "ArrowRight", "Control+z", "Control+Shift+z"]) {
    await page.keyboard.press(key);
  }
  await expect(page.locator("ods-confirm-dialog")).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Redo" })).toBeEnabled();
});

/** Makes the basic dashboard "Hall", three columns by two rows, and leaves it open. */
const openHall = async (page: Page) => {
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await importFile(page, storedDashboardFile("version-2-basic"));
  await skipEntities(page);
  await expect(page.locator("ods-region-layer .slot")).toHaveCount(4);
};

const errorText = (page: Page) => page.locator("ha-alert[alert-type=error]");

test("a basic file replaces the grid with its widgets in one undo step", async ({
  page,
}) => {
  await openHall(page);
  const file = JSON.parse(storedDashboardFile("version-2-basic"));
  file.dashboard.name = "Other";
  file.dashboard.language = "de";
  file.dashboard.layout = {
    columns: 1,
    rows: 2,
    gap: 0,
    regions: ["top", "bottom"].map((id, row) => ({
      id,
      row,
      column: 0,
      rowSpan: 1,
      columnSpan: 1,
    })),
  };
  file.dashboard.items = [{ ...file.dashboard.items[0], region: "bottom" }];
  const sentDashboard = async () => {
    const call = await lastCall(page, "opendisplay_studio/compose_preview");
    return (call as { dashboard: Record<string, unknown> }).dashboard;
  };

  await importFile(page, JSON.stringify(file));
  await expect(dialog(page)).toContainText("replaces the grid and all widgets");
  await showEntities(page);
  await skipEntities(page);

  await expect(page.locator("ods-region-layer .slot")).toHaveCount(2);
  await expect(
    page.getByRole("textbox", { name: "Dashboard name" })
  ).toHaveValue("Hall");
  await expect
    .poll(sentDashboard)
    .toMatchObject({ mode: "basic", language: "de", display: { width: 640 } });
  const [widget] = (await sentDashboard()).items as Array<{ frame: object }>;
  expect(widget.frame).toMatchObject({
    x: 10,
    y: 192,
    width: 620,
    height: 182,
  });

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("ods-region-layer .slot")).toHaveCount(4);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect
    .poll(sentDashboard)
    .toMatchObject({ language: "pl", layout: { columns: 3 } });

  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.locator("ods-region-layer .slot")).toHaveCount(2);
  await expect
    .poll(sentDashboard)
    .toMatchObject({ language: "de", layout: { columns: 1 } });
});

test("a file of the other editor is refused in both directions", async ({
  page,
}) => {
  const layers = page.locator(".layer-row");
  const before = await layers.count();
  await importFile(page, storedDashboardFile("version-2-basic"));
  await expect(errorText(page)).toContainText("holds a Basic dashboard");
  await expect(dialog(page)).toHaveCount(0);
  await expect(layers).toHaveCount(before);

  await importFile(page, storedDashboardFile("version-1-basic"));
  await expect(errorText(page)).toContainText("did not save the grid");
  await expect(dialog(page)).toHaveCount(0);

  await openHall(page);
  await importFile(page, storedDashboardFile("version-2-advanced"));
  await expect(errorText(page)).toContainText("holds an Advanced dashboard");
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator("ods-region-layer .slot")).toHaveCount(4);
});

test("while the dialog is open, keys do not reach the dashboard behind it", async ({
  page,
}) => {
  await kitchenWidget(page).click();
  await importFile(page, storedDashboardFile("version-1-advanced"));
  await expect(dialog(page).getByRole("dialog")).toBeFocused();
  const before = await page.locator(".layer-row").count();

  await page.keyboard.press("Delete");
  await expect(page.locator("ods-confirm-dialog")).toHaveCount(0);
  await expect(page.locator(".layer-row")).toHaveCount(before);
  await expect(dialog(page)).toHaveCount(1);

  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Import", exact: true })
  ).toBeFocused();
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

/** Presses a button behind the dialog, as code could; a user cannot reach it. */
const pressBehind = (page: Page, name: string) =>
  page
    .getByRole("button", { name, exact: true, includeHidden: true })
    .evaluate((button: HTMLButtonElement) => button.click());

test("Tab stays in the import dialog", async ({ page }) => {
  await importFile(page, storedDashboardFile("version-1-advanced"));
  await expect(dialog(page)).toHaveCount(1);

  await expectFocusStaysIn(page, "ods-import-dialog");
});

test("leaving the view drops an import that waits for an answer", async ({
  page,
}) => {
  await importFile(page, storedDashboardFile("version-1-advanced"));
  await expect(dialog(page)).toHaveCount(1);
  await pressBehind(page, "Dashboards");
  await expect(dialog(page)).toHaveCount(0);

  await openDashboard(page, "Kitchen display");
  await expect(dialog(page)).toHaveCount(0);
  await kitchenWidget(page).click();
  await page.keyboard.press("Delete");
  await expect(page.locator("ods-confirm-dialog")).toHaveCount(1);
});

test("a drag ends when a file replaces the elements, and undo puts them back", async ({
  page,
}) => {
  const before = await kitchenWidget(page).boundingBox();
  if (!before) throw new Error("The widget is not on the canvas");
  const place = (await kitchenWidget(page).getAttribute("style")) ?? "";
  await onCommand(page, "opendisplay_studio/prepare_import", "wait");
  await importFile(page, storedDashboardFile("version-1-advanced"));
  await page.mouse.move(before.x + 40, before.y + 40);
  await page.mouse.down();
  await page.mouse.move(before.x + 90, before.y + 70, { steps: 4 });
  await expect(kitchenWidget(page)).not.toHaveAttribute("style", place);

  await finishCommands(page);
  for (const name of ["Next", "Skip"]) {
    await dialog(page)
      .getByRole("button", { name, exact: true })
      .press("Enter");
  }
  await finishCommands(page);
  await expect(dialog(page)).toHaveCount(0);
  await expect(kitchenWidget(page)).toHaveCount(0);
  await page.mouse.move(before.x + 120, before.y + 90, { steps: 3 });
  await page.mouse.up();

  await page.keyboard.press("Control+z");
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect(kitchenWidget(page)).toHaveAttribute("style", place);
});

test("a drag in the layers ends when a file replaces the elements", async ({
  page,
}) => {
  const file = JSON.parse(storedDashboardFile("version-1-advanced"));
  const [first] = file.dashboard.items;
  file.dashboard.items = ["temperature", "n1", "n2"].map((id) => ({
    ...first,
    id,
    name: id,
  }));
  await onCommand(page, "opendisplay_studio/prepare_import", "wait");
  await importFile(page, JSON.stringify(file));
  await holdRowOverRoot(page, "temperature");

  await finishCommands(page);
  for (const name of ["Next", "Skip"]) {
    await dialog(page)
      .getByRole("button", { name, exact: true })
      .press("Enter");
  }
  await finishCommands(page);
  await expect(page.locator(".layer-row")).toHaveCount(3);
  const before = await rowIds(page);
  await letGoOverRoot(page);

  expect(await rowIds(page)).toEqual(before);
  // The import is the only step to undo.
  await page.keyboard.press("Control+z");
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

for (const leave of ["cancelling", "leaving the view"]) {
  test(`${leave} while the file is applied changes nothing`, async ({
    page,
  }) => {
    const layers = page.locator(".layer-row");
    const before = await layers.count();
    await importFile(page, storedDashboardFile("version-1-advanced"));
    await expect(dialog(page)).toHaveCount(1);
    await onCommand(page, "opendisplay_studio/prepare_import", "wait");
    await showEntities(page);
    await skipEntities(page);

    if (leave === "cancelling") {
      await dialog(page).getByRole("button", { name: "Cancel" }).click();
    } else {
      await pressBehind(page, "Dashboards");
    }
    await finishCommands(page);
    await expect(dialog(page)).toHaveCount(0);

    if (leave !== "cancelling") await openDashboard(page, "Kitchen display");
    await expect(layers).toHaveCount(before);
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  });
}

test("an address left out of a file does not reach the open dashboard", async ({
  page,
}) => {
  const requests = watchRequests(page);
  const layers = page.locator(".layer-row");
  const before = await layers.count();
  await importFile(page, fileWithAddresses());
  await expect(dialog(page)).toContainText(PHOTO_ADDRESS);
  expect(JSON.stringify(await sentItems(page))).not.toContain(".example");
  expect(requests).toEqual([]);

  await dialog(page).getByRole("button", { name: "Leave out all" }).click();
  await expect(
    dialog(page).getByRole("checkbox", { checked: true })
  ).toHaveCount(2);
  await dialog(page).getByRole("button", { name: "Import" }).click();

  await expect(layers).toHaveCount(1);
  await expect
    .poll(async () => JSON.stringify(await sentItems(page)))
    .toContain("/local/b.png");
  expect(JSON.stringify(await sentItems(page))).not.toContain(".example");
  expect(requests).toEqual([]);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(layers).toHaveCount(before);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});
