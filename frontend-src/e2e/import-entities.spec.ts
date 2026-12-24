import { expect, test, type Page } from "@playwright/test";
import {
  fileWithAddresses,
  fileWithEntities,
  fileWithSlots,
  lastCall,
  openDashboard,
  PHOTO_ADDRESS,
  storedDashboardFile,
  withoutRandomUuid,
} from "./helpers";

/** The second step of an import: the user's own entities instead of those of the file. */

const CREATE = "opendisplay_studio/create_dashboard";

test.beforeEach(async ({ page }) => {
  await withoutRandomUuid(page);
  await page.goto("/");
  await expect(page.getByText("3 dashboards", { exact: true })).toBeVisible();
});

const importFile = async (page: Page, content: string) => {
  const waiting = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  const chooser = await waiting;
  await chooser.setFiles({
    name: "dashboard.json",
    mimeType: "application/json",
    buffer: Buffer.from(content),
  });
};

const dialog = (page: Page) => page.locator("ods-import-dialog");

const press = (page: Page, name: string) =>
  dialog(page).getByRole("button", { name, exact: true }).click();

/** The question about one entity or slot. */
const question = (page: Page, name: string) =>
  dialog(page).getByRole("group", { name, exact: true });

const openPicker = (page: Page, name: string) =>
  question(page, name)
    .getByRole("button", { name: "Your entity", exact: true })
    .last()
    .click();

const choose = async (page: Page, name: string, entity: string) => {
  await openPicker(page, name);
  await dialog(page).getByRole("option", { name: entity, exact: true }).click();
  await expect(dialog(page).getByRole("option")).toHaveCount(0);
};

const createdItems = async (page: Page) => {
  const { dashboard } = (await lastCall(page, CREATE)) as {
    dashboard: { items: unknown[] };
  };
  return JSON.stringify(dashboard.items);
};

const storedNames = (page: Page) =>
  page.evaluate(() =>
    window.__ODS_E2E__.dashboards().map((dashboard) => dashboard.name)
  );

test("an entity is asked for once and replaced in everything that uses it", async ({
  page,
}) => {
  await importFile(page, fileWithEntities());

  await expect(dialog(page)).toContainText("Choose your entities");
  await expect(question(page, "sensor.hall")).toContainText(
    "Used by: Hall card, History, Label"
  );
  await expect(question(page, "sensor.hall")).toContainText(
    "not in your Home Assistant"
  );
  await expect(question(page, "sensor.kitchen_power")).toContainText(
    "You have this one too: Kitchen power"
  );
  await expect(dialog(page)).toContainText("Entities in it: sensor.hall");

  await openPicker(page, "sensor.hall");
  await expect(dialog(page).getByRole("option")).toHaveText([
    "sensor.kitchen_temperature",
    "sensor.kitchen_power",
  ]);
  await page
    .getByRole("option", { name: "sensor.kitchen_temperature" })
    .click();
  expect(await storedNames(page)).toHaveLength(3);
  await press(page, "Import");

  await expect(dialog(page)).toHaveCount(0);
  const items = await createdItems(page);
  expect(items).not.toContain("sensor.hall");
  expect(items.split("sensor.kitchen_temperature")).toHaveLength(4);
  expect(items).toContain("sensor.kitchen_power");
});

test("skipping keeps every entity of the file", async ({ page }) => {
  await importFile(page, fileWithEntities());
  await choose(page, "sensor.hall", "sensor.kitchen_temperature");
  await press(page, "Skip");

  await expect(dialog(page)).toHaveCount(0);
  const items = await createdItems(page);
  expect(items.split("sensor.hall")).toHaveLength(4);
  expect(items).not.toContain("sensor.kitchen_temperature");
});

test("a choice can be taken back, which keeps the entity of the file", async ({
  page,
}) => {
  await importFile(page, fileWithEntities());
  await choose(page, "sensor.hall", "sensor.kitchen_temperature");
  await question(page, "sensor.hall")
    .getByRole("button", { name: "Clear" })
    .click();
  await press(page, "Import");

  await expect(dialog(page)).toHaveCount(0);
  expect((await createdItems(page)).split("sensor.hall")).toHaveLength(4);
});

test("Escape and a click beside the list close only the list", async ({
  page,
}) => {
  await importFile(page, fileWithEntities());
  const search = page.getByRole("textbox", { name: "Search" });

  await openPicker(page, "sensor.hall");
  await expect(search).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(search).toHaveCount(0);
  await expect(dialog(page)).toHaveCount(1);
  await expect(
    question(page, "sensor.hall").getByRole("button", { name: "Your entity" })
  ).toBeFocused();

  await openPicker(page, "sensor.hall");
  await expect(search).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(search).toHaveCount(0);
  await expect(dialog(page)).toHaveCount(1);

  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  expect(await storedNames(page)).toHaveLength(3);
});

test("a slot fills both its widgets, and a skipped one stays empty", async ({
  page,
}) => {
  await importFile(page, fileWithSlots());
  await expect(question(page, "Weather at home")).toContainText(
    "Used by: today, week"
  );
  await openPicker(page, "Weather at home");
  await expect(dialog(page).getByRole("option")).toHaveText(["weather.home"]);
  await dialog(page).getByRole("option", { name: "weather.home" }).click();
  // The weather takes one entity and the calendar several.
  await expect(
    question(page, "Weather at home").getByRole("button", {
      name: "Your entity",
    })
  ).toHaveCount(1);
  await choose(page, "Your calendar", "calendar.family");
  await expect(
    question(page, "Your calendar").getByRole("button", { name: "Your entity" })
  ).toHaveCount(2);
  await question(page, "Your calendar")
    .getByRole("button", { name: "Clear" })
    .click();
  await press(page, "Import");

  await expect(dialog(page)).toHaveCount(0);
  const { dashboard } = (await lastCall(page, CREATE)) as {
    dashboard: Record<string, unknown>;
  };
  const weather = { sources: { weather: [{ id: "weather.home" }] } };
  expect(dashboard.items).toMatchObject([
    { id: "today", widget: weather },
    { id: "week", widget: weather },
    { id: "dates", widget: { sources: { calendars: [] } } },
  ]);
  expect(dashboard).not.toHaveProperty("slots");
});

test("going back keeps the choices, and cancelling imports nothing", async ({
  page,
}) => {
  const file = JSON.parse(fileWithEntities());
  const { items } = JSON.parse(fileWithAddresses()).dashboard;
  file.dashboard.items.push(...items);
  await importFile(page, JSON.stringify(file));

  await expect(dialog(page)).toContainText(PHOTO_ADDRESS);
  await expect(dialog(page)).not.toContainText("Choose your entities");
  await press(page, "Next");
  await expect(
    page.getByRole("heading", { name: "Choose your entities" })
  ).toBeFocused();
  await expect(question(page, "alarm_control_panel.home")).toBeVisible();
  await choose(page, "sensor.hall", "sensor.kitchen_temperature");

  await press(page, "Back");
  await expect(dialog(page)).toContainText(PHOTO_ADDRESS);
  await press(page, "Leave out all");
  await press(page, "Next");
  // Only an image that is not imported has used it.
  await expect(question(page, "alarm_control_panel.home")).toHaveCount(0);
  await expect(question(page, "sensor.hall")).toContainText(
    "sensor.kitchen_temperature"
  );

  await press(page, "Cancel");
  await expect(dialog(page)).toHaveCount(0);
  expect(await storedNames(page)).toHaveLength(3);
});

test("replacing the open dashboard with other entities is one undo step", async ({
  page,
}) => {
  await openDashboard(page, "Kitchen display");
  const layers = page.locator(".layer-row");
  const before = await layers.count();
  await importFile(page, fileWithEntities());
  await expect(dialog(page)).toContainText("replaces the elements");
  await press(page, "Next");
  await choose(page, "sensor.hall", "sensor.kitchen_temperature");
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await press(page, "Import");

  await expect(layers).toHaveCount(3);
  await expect
    .poll(async () =>
      JSON.stringify(await lastCall(page, "opendisplay_studio/compose_preview"))
    )
    .toContain("states('sensor.kitchen_temperature')");

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(layers).toHaveCount(before);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("a basic dashboard asks for its entities too", async ({ page }) => {
  await importFile(page, storedDashboardFile("version-2-basic"));
  const missing = dialog(page)
    .getByRole("group")
    .filter({ hasText: "not in your Home Assistant" })
    .first();
  const id = await missing.locator("code").innerText();
  await choose(page, id, "sensor.kitchen_power");
  await press(page, "Import");

  await expect(dialog(page)).toHaveCount(0);
  const items = await createdItems(page);
  expect(items).toContain("sensor.kitchen_power");
  expect(items).not.toContain(`"${id}"`);
});

test("an equal name does not hide a question when an address is left out", async ({
  page,
}) => {
  const file = JSON.parse(fileWithAddresses());
  const [label] = JSON.parse(fileWithEntities()).dashboard.items.slice(-1);
  const [photo] = file.dashboard.items;
  file.dashboard.items = [
    { ...photo, name: "Label" },
    { ...label, name: "Label" },
  ];
  await importFile(page, JSON.stringify(file));
  await press(page, "Next");
  await choose(page, "sensor.hall", "sensor.kitchen_temperature");

  await press(page, "Back");
  await dialog(page).getByRole("checkbox", { name: "Leave out:" }).check();
  await press(page, "Next");
  await expect(question(page, "sensor.hall")).toContainText("Used by: Label");
  await expect(question(page, "sensor.hall")).toContainText(
    "sensor.kitchen_temperature"
  );
  await press(page, "Import");

  await expect(dialog(page)).toHaveCount(0);
  const items = await createdItems(page);
  expect(items).not.toContain(PHOTO_ADDRESS);
  expect(items).not.toContain("sensor.hall");
  expect(items).toContain("sensor.kitchen_temperature");
});

test("a file with too many entities is imported with them", async ({
  page,
}) => {
  const file = JSON.parse(fileWithEntities());
  const [, history] = file.dashboard.items;
  history.primitive.data = Array.from({ length: 201 }, (_, index) => ({
    entity: `sensor.n${index}`,
  }));
  await importFile(page, JSON.stringify(file));

  await expect(dialog(page)).toContainText("Check the entities");
  await expect(dialog(page)).toContainText("too many entities or templates");
  await expect(dialog(page).getByRole("group")).toHaveCount(0);
  await expect(
    dialog(page).getByRole("button", { name: "Skip", exact: true })
  ).toHaveCount(0);
  await press(page, "Import");

  await expect(dialog(page)).toHaveCount(0);
  const items = await createdItems(page);
  expect(items).toContain("sensor.n200");
  expect(items).toContain("sensor.hall");
});

test("what Studio does not know is named, without a picker", async ({
  page,
}) => {
  await page.evaluate(() => window.__ODS_E2E__.installPackage("rooms"));
  await openDashboard(page, "Kitchen display");
  await page.getByRole("button", { name: "Reload widgets" }).click();
  const file = JSON.parse(fileWithEntities());
  const [card] = file.dashboard.items;
  const sources = {
    rooms: [{ id: "kitchen" }],
    future: [{ id: "sensor.hall" }],
  };
  const widget = { ...card.widget, type: "rooms", sources };
  file.dashboard.items = [{ ...card, name: "Living room", widget }];
  await importFile(page, JSON.stringify(file));
  await press(page, "Next");

  await expect(question(page, "sensor.hall")).toContainText(
    "Studio does not know one of the filters"
  );
  await expect(
    dialog(page).getByRole("button", { name: "Your entity" })
  ).toHaveCount(0);
  await expect(dialog(page)).toContainText(
    /such as a device or an area, and keep what the file has: Living room/
  );
});

test("the fields come when Home Assistant loads its form after the dialog opened", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const define = customElements.define.bind(customElements);
    customElements.define = (name, element) => {
      if (name === "ha-form") {
        window.addEventListener("load-form", () => define(name, element));
      } else {
        define(name, element);
      }
    };
  });
  await page.goto("/");
  // Import is the first thing used, so nothing else has loaded the form.
  await importFile(page, fileWithEntities());
  await expect(question(page, "sensor.hall")).toBeVisible();
  const pickers = dialog(page).getByRole("button", { name: "Your entity" });
  await expect(pickers).toHaveCount(0);

  await page.evaluate(() => window.dispatchEvent(new Event("load-form")));
  await expect(pickers).toHaveCount(2);
  await choose(page, "sensor.hall", "sensor.kitchen_temperature");
  await press(page, "Import");

  await expect(dialog(page)).toHaveCount(0);
  expect(await createdItems(page)).not.toContain("sensor.hall");
});
