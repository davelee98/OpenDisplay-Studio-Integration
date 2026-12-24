import { expect, test, type FileChooser, type Page } from "@playwright/test";
import { lastCall, storedDashboardFile, withoutRandomUuid } from "./helpers";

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

/** Stands between the panel and the backend for the command that makes a dashboard. */
const onCreate = (page: Page, how: "refuse" | "wait") =>
  page.evaluate((behaviour) => {
    const panel = document.querySelector("ods-app") as HTMLElement & {
      hass: { callWS: (message: { type: string }) => Promise<unknown> };
    };
    const { hass } = panel;
    const answer = async (message: { type: string }): Promise<unknown> => {
      if (message.type !== "opendisplay_studio/create_dashboard") {
        return hass.callWS(message);
      }
      if (behaviour === "refuse") throw { message: "dashboard limit reached" };
      await new Promise((resolve) =>
        window.addEventListener("finish-create", resolve, { once: true })
      );
      return hass.callWS(message);
    };
    panel.hass = { ...hass, callWS: answer };
  }, how);

const finishCreate = (page: Page) =>
  page.evaluate(() => window.dispatchEvent(new Event("finish-create")));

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
  await onCreate(page, "refuse");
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
  await onCreate(page, "wait");
  await duplicateOffice(page);

  await chooser.element().dispatchEvent("cancel");
  await duplicateOffice(page);
  await finishCreate(page);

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
  await dialog(page).getByRole("button", { name: "Import" }).click();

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

  await onCreate(page, "refuse");
  await importFile(page, file);
  await dialog(page).getByRole("button", { name: "Import" }).click();
  await expect(page.getByText("dashboard limit reached")).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await expectNothingCreated(page);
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
