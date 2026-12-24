import { expect, test, type FileChooser, type Page } from "@playwright/test";
import {
  finishCommands,
  lastCall,
  showEntities,
  skipEntities,
  onCommand,
  storedDashboardFile,
  withoutRandomUuid,
  fileWithAddresses,
  PHOTO_ADDRESS,
  TEMPLATE_ADDRESS,
  watchRequests,
} from "./helpers";

/** Importing a dashboard file in the gallery, which makes a new dashboard from it. */

const FILE = {
  format: "opendisplay-studio-dashboard",
  version: 1,
  dashboard: {
    name: "Garden",
    display: {
      profileId: "custom",
      width: 640,
      height: 384,
      palette: "spectra6",
      background: "yellow",
      padding: 4,
      snapSize: 5,
      rotation: 0,
      mediaAsDesigned: false,
    },
    items: [
      {
        id: "sun",
        kind: "primitive",
        primitive: {
          type: "rectangle",
          x_start: 10,
          y_start: 10,
          x_end: 90,
          y_end: 50,
          fill: "green",
        },
      },
    ],
  },
};

test.beforeEach(async ({ page }) => {
  await withoutRandomUuid(page);
  await page.goto("/");
  await expect(page.getByText("3 dashboards", { exact: true })).toBeVisible();
});

const openChooser = async (page: Page): Promise<FileChooser> => {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  return chooser;
};

const choose = (chooser: FileChooser, content: string) =>
  chooser.setFiles({
    name: "dashboard.json",
    mimeType: "application/json",
    buffer: Buffer.from(content),
  });

const importFile = async (page: Page, content: string) =>
  choose(await openChooser(page), content);

const CREATE = "opendisplay_studio/create_dashboard";

const duplicateOffice = async (page: Page) => {
  await page
    .getByRole("button", { name: "Open dashboard Office status", exact: true })
    .hover();
  await page
    .getByRole("button", { name: "Dashboard actions for Office status" })
    .click();
  await page.getByRole("menuitem", { name: "Duplicate" }).click();
};

const editorName = (page: Page) =>
  page.getByRole("textbox", { name: "Dashboard name" });

const showGallery = (page: Page) =>
  page.getByRole("button", { name: "Dashboards", exact: true }).click();

const storedNames = (page: Page) =>
  page.evaluate(() =>
    window.__ODS_E2E__.dashboards().map((dashboard) => dashboard.name)
  );

const expectNothingCreated = async (page: Page) => {
  await expect(page.getByText("3 dashboards", { exact: true })).toBeVisible();
  expect(await storedNames(page)).toHaveLength(3);
};

test("a file becomes a new draft with its own display and opens in the editor", async ({
  page,
}) => {
  await importFile(page, JSON.stringify(FILE));

  await expect(editorName(page)).toHaveValue("Garden");
  await expect(page.locator(".workspace-meta")).toContainText("640 × 384 px");
  await expect(page.locator(".layer-row")).toHaveCount(1);
  await expect(page.locator("ods-import-dialog")).toHaveCount(0);
  const { dashboard } = (await lastCall(
    page,
    "opendisplay_studio/create_dashboard"
  )) as { dashboard: Record<string, unknown> };
  expect(dashboard).toMatchObject({
    id: "",
    name: "Garden",
    status: "draft",
    display: { ...FILE.dashboard.display, deviceId: null },
    items: FILE.dashboard.items,
  });

  await showGallery(page);
  await expect(page.getByText("4 dashboards", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Open dashboard Garden" })
  ).toBeVisible();
});

test("a name that is in use becomes a copy", async ({ page }) => {
  const dashboard = { ...FILE.dashboard, name: "Office status" };
  await importFile(page, JSON.stringify({ ...FILE, dashboard }));

  await expect(editorName(page)).toHaveValue("Office status copy");
});

test("a file that cannot be read makes nothing and says why", async ({
  page,
}) => {
  await importFile(page, "this is not json");
  await expect(page.getByText("The file is not a JSON file")).toBeVisible();
  await expectNothingCreated(page);

  await importFile(page, JSON.stringify({ hello: "world" }));
  await expect(page.getByText("This is not a dashboard file")).toBeVisible();
  await expect(page.getByText("The file is not a JSON file")).toHaveCount(0);
  await expectNothingCreated(page);
});

test("cancelling the file chooser changes nothing", async ({ page }) => {
  const chooser = await openChooser(page);
  await chooser.element().dispatchEvent("cancel");

  await expect(page.locator("ha-alert")).toHaveCount(0);
  await expectNothingCreated(page);
  await importFile(page, JSON.stringify(FILE));
  await expect(editorName(page)).toHaveValue("Garden");
});

test("a failed save adds nothing, and the import can be tried again", async ({
  page,
}) => {
  await onCommand(page, CREATE, "refuse");
  await importFile(page, JSON.stringify(FILE));
  await expect(page.getByText("dashboard limit reached")).toBeVisible();
  await expectNothingCreated(page);

  await page.evaluate(() => window.__ODS_E2E__.replaceHass());
  await importFile(page, JSON.stringify(FILE));
  await expect(editorName(page)).toHaveValue("Garden");
});

test("only one of two open file choosers makes a dashboard", async ({
  page,
}) => {
  const first = await openChooser(page);
  const second = await openChooser(page);
  await choose(second, JSON.stringify(FILE));
  await expect(editorName(page)).toHaveValue("Garden");

  await choose(first, JSON.stringify(FILE));
  await showGallery(page);

  await expect(page.getByText("4 dashboards", { exact: true })).toBeVisible();
  expect(await storedNames(page)).toHaveLength(4);
});

test("cancelling the file chooser leaves another save alone", async ({
  page,
}) => {
  const chooser = await openChooser(page);
  await onCommand(page, CREATE, "wait");
  await duplicateOffice(page);

  await chooser.element().dispatchEvent("cancel");
  await duplicateOffice(page);
  await finishCommands(page);

  await expect(page.getByText("4 dashboards", { exact: true })).toBeVisible();
  expect(await storedNames(page)).toHaveLength(4);
});

test("a failed import shows only its own message and keeps the focus", async ({
  page,
}) => {
  await page.evaluate(() =>
    window.__ODS_E2E__.breakDashboard("demo", "an earlier failure")
  );
  await page
    .getByRole("button", { name: "Open dashboard Kitchen display" })
    .click();
  await expect(page.getByText("an earlier failure")).toBeVisible();
  await showGallery(page);
  await expect(page.locator("ha-alert")).toHaveCount(1);

  const button = page.getByRole("button", { name: "Import", exact: true });
  await button.focus();
  const chooser = page.waitForEvent("filechooser");
  await button.click();
  await choose(await chooser, "this is not json");

  await expect(page.locator("ha-alert")).toHaveCount(1);
  await expect(page.locator("ha-alert")).toHaveText(
    "The file is not a JSON file"
  );
  await expect(button).toBeFocused();
});

test("unsaved changes of the open dashboard are kept unless the user discards them", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "Open dashboard Kitchen display" })
    .click();
  await editorName(page).fill("Kitchen draft");
  await showGallery(page);

  page.once("dialog", (dialog) => dialog.dismiss());
  await importFile(page, JSON.stringify(FILE));

  await expect(page.getByText("4 dashboards", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Open dashboard Kitchen display" })
    .click();
  await expect(editorName(page)).toHaveValue("Kitchen draft");
});

const dialog = (page: Page) => page.locator("ods-import-dialog");

const createdDashboard = async (page: Page) => {
  const call = await lastCall(page, "opendisplay_studio/create_dashboard");
  return (call as { dashboard: Record<string, unknown> }).dashboard;
};

test("a basic file becomes a basic dashboard with its grid and language", async ({
  page,
}) => {
  const file = storedDashboardFile("version-2-basic");
  await importFile(page, file);
  await skipEntities(page);

  await expect(page.locator("ods-region-layer .slot")).toHaveCount(4);
  await expect(dialog(page)).toHaveCount(0);
  const { layout, items } = JSON.parse(file).dashboard;
  expect(await createdDashboard(page)).toMatchObject({
    mode: "basic",
    language: "pl",
    layout,
    items,
  });
});

test("a file that lost its grid becomes an advanced dashboard after asking", async ({
  page,
}) => {
  const file = storedDashboardFile("version-1-basic");
  await importFile(page, file);
  await expect(dialog(page)).toContainText("The grid cannot be restored");
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expectNothingCreated(page);

  await importFile(page, file);
  await showEntities(page);
  await skipEntities(page);

  await expect(editorName(page)).toHaveValue("Hall");
  await expect(page.locator(".layer-row")).toHaveCount(2);
  const { mode, items } = await createdDashboard(page);
  expect(mode).toBe("advanced");
  const saved = JSON.parse(file).dashboard.items as Array<{ frame: object }>;
  expect(items).toMatchObject(saved.map(({ frame }) => ({ frame })));
  expect(JSON.stringify(items)).not.toContain('"region"');
});

test("widgets and fonts that are not installed are listed before the import", async ({
  page,
}) => {
  const file = storedDashboardFile("version-2-basic")
    .replace('"sensor-card"', '"wind-rose"')
    .replace('"ppb.ttf"', '"Garden Sans.ttf"');
  await importFile(page, file);

  await expect(dialog(page).getByRole("listitem")).toHaveText([
    "wind-rose",
    "Garden Sans.ttf",
  ]);
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expectNothingCreated(page);

  await onCommand(page, CREATE, "refuse");
  await importFile(page, file);
  await dialog(page).getByRole("button", { name: "Import" }).click();
  await expect(page.getByText("dashboard limit reached")).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await expectNothingCreated(page);
});

test("web addresses are shown as text before anything is made or loaded", async ({
  page,
}) => {
  const requests = watchRequests(page);
  await importFile(page, fileWithAddresses());

  const entries = dialog(page).locator("ods-import-addresses li");
  await expect(entries).toHaveCount(2);
  await expect(entries.nth(0)).toContainText(PHOTO_ADDRESS);
  await expect(entries.nth(0)).toContainText("Used by: photo");
  await expect(entries.nth(0)).not.toContainText("template");
  await expect(entries.nth(1)).toContainText(TEMPLATE_ADDRESS);
  await expect(entries.nth(1)).toContainText(
    "It can send values from your Home Assistant to the server"
  );
  await expect(dialog(page).locator("a, img")).toHaveCount(0);
  await expect(entries.getByRole("checkbox", { checked: true })).toHaveCount(0);
  expect(
    await lastCall(page, "opendisplay_studio/compose_preview")
  ).toBeUndefined();
  expect(requests).toEqual([]);

  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  await expectNothingCreated(page);
});

test("an unconfirmed import keeps the choices open for a retry", async ({
  page,
}) => {
  await importFile(page, fileWithAddresses());
  const choice = dialog(page).getByRole("checkbox", {
    name: "Leave out: spy.example",
  });
  await choice.check();
  const confirm = dialog(page).getByRole("button", { name: "Import" });
  await onCommand(page, CREATE, "unconfirmed");
  await confirm.click();
  await expect(dialog(page)).toContainText("Couldn’t confirm the save.");
  await expect(choice).toBeChecked();
  await confirm.click();
  await expect(page.locator(".layer-row")).toHaveCount(2);
});

test("only what the user leaves out is missing in the new dashboard", async ({
  page,
}) => {
  await importFile(page, fileWithAddresses());
  const entries = dialog(page).locator("ods-import-addresses li");
  const leaveOut = entries.getByRole("checkbox", { name: "Leave out:" });
  await expect(leaveOut.nth(1)).toHaveAccessibleName("Leave out: spy.example");
  await leaveOut.nth(0).check();
  await expect(entries.nth(0)).toContainText(
    "left out of the dashboard: photo"
  );
  await leaveOut.nth(0).uncheck();
  await expect(entries.nth(0)).not.toContainText("left out of the dashboard");
  await leaveOut.nth(1).check();
  await dialog(page).getByRole("button", { name: "Import" }).click();

  await expect(page.locator(".layer-row")).toHaveCount(2);
  const { items } = await createdDashboard(page);
  expect((items as Array<{ id: string }>).map(({ id }) => id)).toEqual([
    "photo",
    "home",
  ]);
  expect(JSON.stringify(items)).not.toContain("spy.example");
});

test("every address can be left out or kept at once", async ({ page }) => {
  await importFile(page, fileWithAddresses());
  const effects = dialog(page).locator("ods-import-addresses [aria-live]");
  const chosen = dialog(page).getByRole("checkbox", { checked: true });

  await dialog(page).getByRole("button", { name: "Leave out all" }).click();
  await expect(chosen).toHaveCount(2);
  await expect(effects.nth(1)).toContainText("left out of the dashboard: spy");
  await dialog(page).getByRole("button", { name: "Keep all" }).click();
  await expect(chosen).toHaveCount(0);
  await expect(effects.nth(1)).toHaveText("");
  await showEntities(page);
  await skipEntities(page);

  await expect(page.locator(".layer-row")).toHaveCount(3);
});

test("a file with too many addresses is refused", async ({ page }) => {
  const file = JSON.parse(fileWithAddresses());
  const [photo] = file.dashboard.items;
  file.dashboard.items = Array.from({ length: 101 }, (_, index) => ({
    ...photo,
    id: `photo-${index}`,
    primitive: { ...photo.primitive, url: `https://a${index}.example/` },
  }));
  await importFile(page, JSON.stringify(file));

  await expect(
    page.getByText("more than 100 different web addresses")
  ).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await expectNothingCreated(page);
});

test("an address cannot hide the server it contacts", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const longServer = `${`${"a".repeat(60)}.`.repeat(4)}evil.example`;
  const file = JSON.parse(fileWithAddresses());
  const [photo, spy] = file.dashboard.items;
  photo.primitive.url = `https://photos.example${"\u2800".repeat(900)}@${longServer}/<b>x</b>\u202E`;
  spy.expressions.url = `https://photos.example${"\n".repeat(40)}{{ states('person.me') }}`;
  await importFile(page, JSON.stringify(file));

  const entries = dialog(page).locator("ods-import-addresses li");
  const server = entries.nth(0).locator(".server");
  await expect(server).toHaveText(longServer);
  await expect(entries.nth(0).locator("code")).toHaveText(
    `https://photos.example\\u{2800}×900@${longServer}/<b>x</b>\\u{202e}`
  );
  await expect(entries.nth(1).locator(".server")).toHaveText(
    "Server not known"
  );
  await expect(entries.nth(1).locator("code")).toContainText(
    "https://photos.example\\u{000a}×40{{ states('person.me') }}"
  );

  // The name is wrapped to its end, never cut or scrolled.
  await server.scrollIntoViewIfNeeded();
  const isWhole = await server.evaluate((element) => {
    const { left, right } = element.getBoundingClientRect();
    return (
      element.scrollWidth <= element.clientWidth + 1 && left >= 0 && right < 360
    );
  });
  expect(isWhole).toBe(true);
  const box = await entries.nth(0).locator("code").boundingBox();
  expect(box?.height).toBeLessThan(100);
});

const leaveOutTheOnlyAddress = async (
  page: Page,
  file: string,
  confirm: () => Promise<void>
) => {
  await importFile(page, file);
  await dialog(page).getByRole("checkbox", { name: "Leave out:" }).check();
  await confirm();
  await expect(dialog(page)).toHaveCount(0);
};

test("a group that lost its only image can still be edited", async ({
  page,
}) => {
  const file = JSON.parse(fileWithAddresses());
  const [photo] = file.dashboard.items;
  file.dashboard.items = [
    {
      id: "group",
      name: "photos",
      kind: "container",
      grouped: true,
      hidden: false,
      locked: false,
      x: 10,
      y: 10,
      width: 100,
      height: 80,
      children: [photo],
    },
  ];
  await leaveOutTheOnlyAddress(page, JSON.stringify(file), () =>
    dialog(page).getByRole("button", { name: "Import" }).click()
  );

  const row = page.locator(".layer-row");
  await expect(row).toHaveCount(1);
  await row.click();
  await page.keyboard.press("Delete");
  await page.getByRole("button", { name: "Delete element" }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row).toHaveCount(1);
});

test("a basic dashboard that lost a setting can still be edited", async ({
  page,
}) => {
  const file = storedDashboardFile("version-2-basic").replace(
    '"sensor.hall"',
    `"${PHOTO_ADDRESS}"`
  );
  await leaveOutTheOnlyAddress(page, file, async () => {
    await showEntities(page);
    await skipEntities(page);
  });

  const { mode, items } = await createdDashboard(page);
  expect(mode).toBe("basic");
  expect(JSON.stringify(items)).not.toContain(PHOTO_ADDRESS);
  const before = (items as object[]).length;
  await page.getByRole("button", { name: "Region A" }).click();
  await page.keyboard.press("Delete");
  await page.getByRole("button", { name: "Delete element" }).click();
  await expect
    .poll(async () => {
      const call = await lastCall(page, "opendisplay_studio/compose_preview");
      return (call?.dashboard as { items: object[] }).items.length;
    })
    .toBe(before - 1);
});

test("the actions of the gallery stay on a narrow page", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });

  await expect(
    page.getByRole("button", { name: "Import", exact: true })
  ).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole("button", { name: "New dashboard", exact: true })
  ).toBeInViewport({ ratio: 1 });
});
