import { expect, test, type Page } from "@playwright/test";
import {
  exportAs,
  fileWithAddresses,
  lastCall,
  libraryItem,
  openKitchen,
  showEntities,
  skipEntities,
  storedDashboardFile,
  withoutRandomUuid,
} from "./helpers";

/** YAML beside JSON for dashboard files; what happens after a file is read is the same. */

test.beforeEach(async ({ page }) => {
  await withoutRandomUuid(page);
  await openKitchen(page);
});

const importYaml = async (page: Page, content: string, name = "a.yaml") => {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await (
    await chooser
  ).setFiles({
    name,
    mimeType: "application/octet-stream",
    buffer: Buffer.from(content),
  });
};

const dialog = (page: Page) => page.locator("ods-import-dialog");
const errorText = (page: Page) => page.locator("ha-alert[alert-type=error]");
const formats = (page: Page) => page.getByRole("dialog", { name: "Export as" });

/** Right after the list closed, the button does not open it again. */
const waitToReopen = (page: Page) => page.waitForTimeout(300);

const showGallery = (page: Page) =>
  page.getByRole("button", { name: "Dashboards", exact: true }).click();

/** The file the panel sends to the backend for a command. */
const sentFile = async (page: Page, command: string) =>
  (await lastCall(page, `opendisplay_studio/${command}`))?.file;

test("Export writes the same dashboard as JSON and as YAML", async ({
  page,
}) => {
  const layers = page.locator(".layer-row");
  const before = await layers.count();
  await libraryItem(page, "Circle").click();
  const json = await exportAs(page, "JSON");
  const yaml = await exportAs(page, "YAML");

  expect(json.name).toBe("kitchen-display.json");
  expect(yaml.name).toBe("kitchen-display.yaml");
  expect(yaml.text).toContain("dashboard:\n  name: Kitchen display\n");

  await page.getByRole("button", { name: "Undo" }).click();
  await importYaml(page, yaml.text);
  await expect(dialog(page)).toContainText("replaces the elements");
  expect(await sentFile(page, "prepare_import")).toMatchObject({
    dashboard: JSON.parse(json.text).dashboard,
  });
  await showEntities(page);
  await skipEntities(page);
  await expect(dialog(page)).toHaveCount(0);
  await expect(layers).toHaveCount(before + 1);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(layers).toHaveCount(before);
});

test("the format is chosen with the keyboard, and Escape goes back", async ({
  page,
}) => {
  const button = page.getByRole("button", { name: "Export", exact: true });
  const yaml = page.getByRole("button", { name: "YAML file" });
  await button.click();
  await expect(formats(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "JSON file" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(formats(page)).toHaveCount(0);
  await expect(button).toBeFocused();

  // A click on the button while the list is open closes it.
  await waitToReopen(page);
  await button.click();
  await expect(formats(page)).toBeVisible();
  await button.click();
  await expect(formats(page)).toHaveCount(0);

  await waitToReopen(page);
  await button.click();
  await page.keyboard.press("Tab");
  await expect(yaml).toBeFocused();
  const download = page.waitForEvent("download");
  await page.keyboard.press("Enter");
  expect((await download).suggestedFilename()).toBe("kitchen-display.yaml");
  await expect(formats(page)).toHaveCount(0);
  await expect(button).toBeFocused();
});

for (const key of ["Space", "Enter"]) {
  test(`${key} opens the list of formats and chooses one`, async ({ page }) => {
    const button = page.getByRole("button", { name: "Export", exact: true });
    await page.getByRole("button", { name: "ODL", exact: true }).focus();
    await page.keyboard.press("Tab");
    await expect(button).toBeFocused();

    await page.keyboard.press(key);
    await expect(page.getByRole("button", { name: "JSON file" })).toBeFocused();
    await page.keyboard.press("Tab");
    const download = page.waitForEvent("download");
    await page.keyboard.press(key);

    expect((await download).suggestedFilename()).toBe("kitchen-display.yaml");
    await expect(button).toBeFocused();
  });

  test(`${key} chooses a format after a click on Export`, async ({ page }) => {
    await page.getByRole("button", { name: "Export", exact: true }).click();
    await expect(page.getByRole("button", { name: "JSON file" })).toBeFocused();
    const download = page.waitForEvent("download");
    await page.keyboard.press(key);

    expect((await download).suggestedFilename()).toBe("kitchen-display.json");
  });
}

test("keys in the list of formats do not reach the dashboard", async ({
  page,
}) => {
  await page.locator('.selection[data-item-id="temperature"]').click();
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await expect(page.getByRole("button", { name: "JSON file" })).toBeFocused();

  await page.keyboard.press("Delete");

  await expect(page.locator("ods-confirm-dialog")).toHaveCount(0);
  await expect(formats(page)).toBeVisible();
});

for (const name of [
  "version-2-basic",
  "version-2-moved-and-split",
  "version-2-texts",
]) {
  test(`the gallery makes the same dashboard of ${name} in YAML`, async ({
    page,
  }) => {
    const file = JSON.parse(storedDashboardFile(name));
    await showGallery(page);
    await importYaml(page, storedDashboardFile(name, "yaml"), "hall.YML");
    await skipEntities(page);

    await expect(
      page.getByRole("textbox", { name: "Dashboard name" })
    ).toHaveValue(file.dashboard.name);
    expect(await sentFile(page, "read_dashboard_file")).toEqual(file);
  });
}

test("a YAML file gets the same questions about its web addresses", async ({
  page,
}) => {
  // JSON in a file named as YAML: every JSON file is YAML too.
  await importYaml(page, fileWithAddresses());

  await expect(dialog(page).locator("ods-import-addresses li")).toHaveCount(2);
});

test("a file of the other editor is refused as YAML too", async ({ page }) => {
  await importYaml(page, storedDashboardFile("version-2-basic", "yaml"));

  await expect(errorText(page)).toContainText("holds a Basic dashboard");
  await expect(dialog(page)).toHaveCount(0);
});

test("what YAML has beyond a dashboard is refused with the line", async ({
  page,
}) => {
  const layers = page.locator(".layer-row");
  const before = await layers.count();
  const refusals = [
    ["name: a\nname: b", "Line 2 repeats a name"],
    ["name: !secret a", "Line 1 has a YAML tag"],
    ["a: &a [1]\nb: *a", "Line 2 has a YAML reference"],
    ["a: 1\n---\nb: 2", "more than one YAML document"],
    ["a: 1\nb: [", "not valid YAML. Look at line 2"],
    ["a: {{ states('sensor.a') }}", "Line 1 has a template without quotes"],
    ["a: .inf", "a number that is too large"],
    ["hello: world", "This is not a dashboard file"],
    ["just text", "This is not a dashboard file"],
    ["", "This is not a dashboard file"],
  ];

  for (const [content, message] of refusals) {
    await importYaml(page, content);
    await expect(errorText(page)).toContainText(message);
  }
  await expect(dialog(page)).toHaveCount(0);
  await expect(layers).toHaveCount(before);
});

test("a narrow page has Import, and a wider one shows all formats", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(button("Export")).toBeHidden();
  await expect(button("Import")).toBeVisible();

  await page.setViewportSize({ width: 620, height: 500 });
  await button("Export").click();
  for (const name of ["JSON file", "YAML file"]) {
    await expect(button(name)).toBeInViewport({ ratio: 1 });
  }
});

/** Somebody else saves a dashboard, so that the next save here has to ask. */
const saveElsewhere = (page: Page, id: string) =>
  page.evaluate(
    (dashboardId) =>
      window.__ODS_E2E__.saveElsewhere(dashboardId, { name: "Theirs" }),
    id
  );

const storedElements = (page: Page, name: string) =>
  page.evaluate(
    (wanted) =>
      window.__ODS_E2E__
        .dashboards()
        .filter((dashboard) => dashboard.name === wanted)
        .map((dashboard) => dashboard.items.map((item) => item.id)),
    name
  );

const elementsOf = (name: string): string[] =>
  JSON.parse(storedDashboardFile(name)).dashboard.items.map(
    (item: { id: string }) => item.id
  );

const conflict = (page: Page) => page.locator("ods-conflict-dialog");
const saveButton = (page: Page) =>
  page.locator("ods-header").getByRole("button", { name: "Save", exact: true });

for (const [choice, name] of [
  ["Overwrite", "Kitchen display"],
  ["Save mine as a copy", "Kitchen display"],
]) {
  test(`${choice}: an imported YAML file meets a newer version`, async ({
    page,
  }) => {
    await importYaml(page, storedDashboardFile("version-2-advanced", "yaml"));
    await showEntities(page);
    await skipEntities(page);
    await expect(dialog(page)).toHaveCount(0);
    await saveElsewhere(page, "demo");
    await saveButton(page).click();
    await expect(conflict(page)).toHaveCount(1);
    expect(await storedElements(page, "Theirs")).toHaveLength(1);

    await conflict(page)
      .getByRole("button", { name: new RegExp(`^${choice}`) })
      .click();

    await expect(conflict(page)).toHaveCount(0);
    await expect(saveButton(page)).toBeDisabled();
    expect(await storedElements(page, name)).toEqual([
      elementsOf("version-2-advanced"),
    ]);
  });
}

test("a dashboard made from a YAML file can be changed and saved, and asks", async ({
  page,
}) => {
  await showGallery(page);
  await importYaml(page, storedDashboardFile("version-2-basic", "yaml"));
  await skipEntities(page);
  const field = page.getByRole("textbox", { name: "Dashboard name" });
  await expect(field).toHaveValue("Hall");

  await field.fill("Hallway");
  await saveButton(page).click();
  await expect(saveButton(page)).toBeDisabled();
  await expect(conflict(page)).toHaveCount(0);
  expect(await storedElements(page, "Hallway")).toEqual([
    elementsOf("version-2-basic"),
  ]);

  const id = await page.evaluate(
    () =>
      window.__ODS_E2E__.dashboards().find(({ name }) => name === "Hallway")?.id
  );
  await saveElsewhere(page, id ?? "");
  await field.fill("Mine");
  await saveButton(page).click();
  await expect(conflict(page)).toHaveCount(1);
});
