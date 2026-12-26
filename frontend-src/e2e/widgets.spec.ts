import { expect, test, type Page } from "@playwright/test";
import {
  builtinWidgetCount,
  lastCall,
  libraryItem,
  openKitchen,
  onCommand,
  openDashboard,
  withoutRandomUuid,
} from "./helpers";

/**
 * A widget is a package: the Library lists it under its category, the inspector asks for
 * its data sources and options, and a package an administrator installs shows up after
 * a reload, without restarting Home Assistant.
 */

const UPDATE = "opendisplay_studio/update_dashboard";

interface SavedWidget {
  type: string;
  sources: Record<string, Array<Record<string, unknown>>>;
  options: Record<string, unknown>;
}

const savedWidgets = async (page: Page): Promise<SavedWidget[]> => {
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const call = (await lastCall(page, UPDATE)) as {
    dashboard: { items: Array<{ kind: string; widget?: SavedWidget }> };
  };
  return call.dashboard.items.flatMap((item) =>
    item.widget ? [item.widget] : []
  );
};

const addAgenda = async (page: Page) => {
  await libraryItem(page, "Agenda").click();
  await expect(
    page.getByRole("heading", { name: "agenda_1", exact: true })
  ).toBeVisible();
};

test.beforeEach(async ({ page }) => {
  await withoutRandomUuid(page);
  await openKitchen(page);
});

test.describe("the library", () => {
  test("lists widgets by category and finds them by purpose", async ({
    page,
  }) => {
    await test.step("lists the widget categories", async () => {
      const categories = page.locator(".catalog-category");

      await expect(categories).toHaveText([
        "Calendar",
        "Sensors",
        "Weather",
        "General",
      ]);
      await expect(page.locator(".user-badge")).toHaveCount(0);
    });

    await test.step("finds a widget by purpose", async () => {
      await page.locator("ods-library").getByRole("searchbox").fill("forecast");

      await expect(libraryItem(page, "Weather")).toBeVisible();
      await expect(libraryItem(page, "Agenda")).toHaveCount(0);
    });
  });
});

test.describe("a new widget", () => {
  test("shows the data sources, options and controls of a new agenda", async ({
    page,
  }) => {
    await addAgenda(page);

    await test.step("lists sources before options", async () => {
      const sections = page.locator(".inspector-section > summary");
      // The layout comes first for every element, then what the widget asks for.
      await expect(sections.nth(0)).toHaveText("Layout");
      await expect(sections.nth(1)).toHaveText("Data sources");
      await expect(sections.nth(2)).toHaveText("Content");
      await expect(sections.nth(3)).toHaveText("Presentation");
      await expect(page.getByLabel("Calendars", { exact: true })).toBeVisible();
      await expect(page.getByLabel("Number of events")).toHaveValue("5");
    });

    await test.step("uses the package labels and defaults", async () => {
      await expect(page.getByLabel("Look ahead (days)")).toBeVisible();
      await expect(page.getByLabel("Group by day")).toBeChecked();
    });

    await test.step("uses compact fields and one Home Assistant picker", async () => {
      const properties = page.locator(".properties");
      // Switches, numbers and short choices are our own fields; only the pickers of Home
      // Assistant (the calendars) keep its form.
      await expect(properties.locator("ods-value-field").first()).toBeVisible();
      await expect(properties.locator("ha-form")).toHaveCount(1);
      await properties.getByText("Presentation", { exact: true }).click();
      await expect(
        properties.getByRole("switch", { name: "Group by day" })
      ).toBeVisible();
      await expect(
        properties.getByRole("spinbutton", { name: "Number of events" })
      ).toHaveValue("5");
    });
  });

  test("starts with the defaults of its package and no picks", async ({
    page,
  }) => {
    await addAgenda(page);

    const widgets = await savedWidgets(page);

    expect(widgets.at(-1)).toMatchObject({
      type: "agenda",
      sources: { calendars: [] },
      options: { maxEvents: 5, days: 14, groupByDay: true, use24h: true },
    });
  });

  test("keeps what was picked, in order, with the fields of each pick", async ({
    page,
  }) => {
    await addAgenda(page);
    await page
      .getByLabel("Calendars", { exact: true })
      .fill("calendar.ola, calendar.jan");

    const picks = page.locator("details.pick-fields");
    await expect(picks).toHaveCount(2);
    await picks.first().locator("summary").click();
    await picks.first().getByLabel("Label").fill("Ola");

    const widgets = await savedWidgets(page);
    expect(widgets.at(-1)?.sources.calendars).toEqual([
      { id: "calendar.ola", label: "Ola" },
      { id: "calendar.jan" },
    ]);
  });

  test("stores an option the way it was typed, as one undo step", async ({
    page,
  }) => {
    await addAgenda(page);

    await page.getByLabel("Number of events").fill("3");

    const widgets = await savedWidgets(page);
    expect(widgets.at(-1)?.options.maxEvents).toBe(3);
    await page.keyboard.press("Control+z");
    await expect(page.getByLabel("Number of events")).toHaveValue("5");
  });
});

test("a table opens its first row, where the entities of the other columns are", async ({
  page,
}) => {
  await libraryItem(page, "Table").click();
  await page
    .getByLabel("First column, one entity per row")
    .fill("sensor.kitchen_temperature, sensor.kitchen_power");

  const rows = page.locator("details.pick-fields");
  const second = rows.first().getByRole("button", { name: "Second column" });
  await expect(second).toBeVisible();
  await expect(rows.last().getByLabel("Name")).toBeHidden();

  await second.click();
  await page.getByRole("option", { name: "sensor.kitchen_power" }).click();
  await expect(second).toHaveText("sensor.kitchen_power");
  await rows.first().getByLabel("Name").fill("Kitchen");

  const widgets = await savedWidgets(page);
  expect(widgets.at(-1)?.sources.rows).toEqual([
    {
      id: "sensor.kitchen_temperature",
      label: "Kitchen",
      value2: "sensor.kitchen_power",
    },
    { id: "sensor.kitchen_power" },
  ]);
});

test("a row of a table keeps its name and other columns when its entity changes", async ({
  page,
}) => {
  await libraryItem(page, "Table").click();
  const entities = page.getByLabel("First column, one entity per row");
  await entities.fill("sensor.kitchen_temperature, sensor.kitchen_power");
  const row = page.locator("details.pick-fields").first();
  await row.getByLabel("Name").fill("Kitchen");
  await row.getByRole("button", { name: "Second column" }).click();
  await page.getByRole("option", { name: "sensor.kitchen_power" }).click();

  // Home Assistant's picker also reports the whole list with one entity replaced.
  await entities.fill("sensor.hall_temperature, sensor.kitchen_power");

  await expect(row.getByLabel("Name")).toHaveValue("Kitchen");
  const widgets = await savedWidgets(page);
  expect(widgets.at(-1)?.sources.rows).toEqual([
    {
      id: "sensor.hall_temperature",
      label: "Kitchen",
      value2: "sensor.kitchen_power",
    },
    { id: "sensor.kitchen_power" },
  ]);
});

test("the kitchen sensor card shows the entity it was given", async ({
  page,
}) => {
  await page.locator(".layer-row").filter({ hasText: "Kitchen" }).click();

  await expect(page.getByLabel("Entity", { exact: true })).toHaveText(
    "sensor.kitchen_temperature"
  );
});

test.describe("reloading widgets", () => {
  const install = (page: Page, name: "hello" | "broken") =>
    page.evaluate(
      (packageName) => window.__ODS_E2E__.installPackage(packageName),
      name
    );

  const reload = async (page: Page) => {
    await page.getByRole("button", { name: "Reload widgets" }).click();
  };

  test("shows a package that was installed, marked as a user widget", async ({
    page,
  }) => {
    await expect(libraryItem(page, "Hello world")).toHaveCount(0);
    await install(page, "hello");

    await reload(page);

    await expect(libraryItem(page, "Hello world")).toBeVisible();
    await expect(libraryItem(page, "Hello world")).toContainText("user");
    await expect(page.locator(".catalog-category")).toContainText(["Examples"]);
    await expect(
      page.getByText(`Widgets reloaded — ${builtinWidgetCount() + 1} loaded`)
    ).toBeVisible();
  });

  test("a broken package is reported and the other widgets keep working", async ({
    page,
  }) => {
    await install(page, "broken");

    await reload(page);

    await expect(
      page.getByText("1 widget package could not be loaded")
    ).toBeVisible();
    await page.getByText("1 widget package could not be loaded").click();
    await expect(page.getByText("unsupported widget API 2")).toBeVisible();
    await expect(libraryItem(page, "Agenda")).toBeVisible();
    await expect(
      page.getByText(
        `Widgets reloaded — ${builtinWidgetCount()} loaded, 1 failed`
      )
    ).toBeVisible();
  });

  test("a dropped user widget renders like any other", async ({ page }) => {
    await install(page, "hello");
    await reload(page);

    await libraryItem(page, "Hello world").click();

    await expect(
      page.getByRole("heading", { name: "hello-world_1", exact: true })
    ).toBeVisible();
    await expect(
      page.getByAltText("Authoritative rendered display preview")
    ).toBeVisible();
  });
});

test("a widget whose package is gone keeps its place and says so", async ({
  page,
}) => {
  await page.evaluate(() => window.__ODS_E2E__.installPackage("hello"));
  await page.getByRole("button", { name: "Reload widgets" }).click();
  await libraryItem(page, "Hello world").click();
  await page.evaluate(() => window.__ODS_E2E__.uninstallPackage("hello"));
  await page.getByRole("button", { name: "Reload widgets" }).click();

  await page.locator(".layer-row").filter({ hasText: "hello-world_1" }).click();

  await expect(
    page.getByText("The widget hello-world is not installed.")
  ).toBeVisible();
  await expect(page.locator(".layer-row")).toHaveCount(2);
});

test.describe("the properties of a widget", () => {
  test("change an option through the compact control", async ({ page }) => {
    await addAgenda(page);

    const days = page.getByRole("spinbutton", { name: "Look ahead (days)" });
    await days.fill("7");
    await days.press("Tab");

    const widgets = await savedWidgets(page);
    expect(widgets.at(-1)).toMatchObject({ options: { days: 7 } });
  });
});

test("the clock says in its properties that it does not show live time", async ({
  page,
}) => {
  await libraryItem(page, "Clock and date").click();
  await expect(
    page.getByRole("heading", { name: "clock_1", exact: true })
  ).toBeVisible();

  await expect(
    page
      .locator("ods-inspector summary")
      .filter({ hasText: "Shows the last refresh, not live time" })
  ).toBeVisible();
});

test("a section title takes a text and an icon, and gives the icon up again", async ({
  page,
}) => {
  await libraryItem(page, "Section title").click();
  await expect(
    page.getByRole("heading", { name: "section-title_1", exact: true })
  ).toBeVisible();
  const inspector = page.locator("ods-inspector");
  const icon = inspector.getByLabel("Icon", { exact: true });

  await inspector.getByLabel("Text", { exact: true }).fill("Living room");
  await inspector.getByLabel("Text", { exact: true }).press("Enter");
  await icon.fill("mdi:sofa");
  const withIcon = await savedWidgets(page);
  await icon.fill("");
  const withoutIcon = await savedWidgets(page);

  expect(withIcon.at(-1)?.options).toMatchObject({
    text: "Living room",
    icon: "mdi:sofa",
  });
  expect(withoutIcon.at(-1)?.options).toMatchObject({
    text: "Living room",
    icon: "",
  });
});

test("example data is marked until a calendar is chosen", async ({ page }) => {
  await addAgenda(page);
  const badge = page.locator("ods-canvas ods-example-badge");
  await expect(badge).toHaveText("Example data");
  await expect(page.locator("ods-inspector")).toContainText("Example data");
  await page.getByLabel("Calendars", { exact: true }).fill("calendar.ola");
  await expect(badge).toHaveCount(0);
  await page.getByRole("button", { name: /^Undo/ }).click();
  await expect(badge).toBeVisible();
});

test("sending immediately names widgets that still need sources", async ({
  page,
}) => {
  await addAgenda(page);
  await page.getByRole("button", { name: "Send to device" }).click();
  await expect(
    page.getByText("The display asks for sources for: agenda_1")
  ).toBeVisible();
});

test("a failed preview after deletion keeps the previous picture labeled", async ({
  page,
}) => {
  await addAgenda(page);
  const label = page.locator("ods-canvas ods-example-badge");
  await expect(label).toBeVisible();
  await onCommand(page, "opendisplay_studio/compose_preview", "refuse");
  await page.keyboard.press("Delete");
  await page.getByRole("button", { name: "Delete element" }).click();
  await expect(page.getByRole("treeitem", { name: "agenda_1" })).toHaveCount(0);
  await expect(page.getByText("dashboard limit reached")).toBeVisible();
  await expect(label).toBeVisible();
});

test("a delayed preview of another dashboard cannot show the last example", async ({
  page,
}) => {
  await addAgenda(page);
  const label = page.locator("ods-canvas ods-example-badge");
  await expect(label).toBeVisible();
  await savedWidgets(page);
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await onCommand(page, "opendisplay_studio/compose_preview", "wait");
  await openDashboard(page, "Hallway overview");
  await expect(page.locator("ods-canvas img")).toHaveCount(0);
});
