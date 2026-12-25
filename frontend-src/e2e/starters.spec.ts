import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  callCount,
  finishCommands,
  lastCall,
  onCommand,
  openGallery,
} from "./helpers";

/** A new dashboard that begins with a starter: picking it and choosing its sources. */

const LIST = "opendisplay_studio/list_starters";
const READ = "opendisplay_studio/read_dashboard_file";
const CREATE = "opendisplay_studio/create_dashboard";

const newDashboard = async (page: Page): Promise<Locator> => {
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  return page.getByRole("dialog", { name: "New dashboard", exact: true });
};

const starters = (dialog: Locator) =>
  dialog.getByRole("radiogroup", { name: "Content", exact: true });

const starter = (dialog: Locator, name: string) =>
  starters(dialog).getByRole("radio", { name, exact: true });

const createButton = (dialog: Locator) =>
  dialog.getByRole("button", { name: "Create dashboard", exact: true });

const step = (page: Page) => page.locator("ods-import-dialog");

const press = (page: Page, name: string) =>
  step(page).getByRole("button", { name, exact: true }).click();

const choose = async (page: Page, slot: string, entity: string) => {
  await step(page)
    .getByRole("group", { name: slot, exact: true })
    .getByRole("button", { name: "Your entity", exact: true })
    .last()
    .click();
  await step(page).getByRole("option", { name: entity, exact: true }).click();
  await expect(step(page).getByRole("option")).toHaveCount(0);
};

/** Replaces what is in a field key by key, and only as long as it keeps the focus. */
const typeInto = async (page: Page, field: Locator, text: string) => {
  await field.focus();
  await field.press("ControlOrMeta+a");
  for (const key of text) {
    await expect(field).toBeFocused();
    await page.keyboard.press(key);
  }
  await expect(field).toHaveValue(text);
};

/** What went wrong, in the dialog of the new dashboard. */
const failure = (page: Page) =>
  page.locator("ods-new-dashboard-dialog > ha-alert");

/** Picks a starter and goes on to its sources. */
const askForSources = async (page: Page, name: string): Promise<Locator> => {
  const dialog = await newDashboard(page);
  await starter(dialog, name).click();
  await createButton(dialog).click();
  await expect(
    step(page).getByRole("heading", { name: "Choose your sources" })
  ).toBeVisible();
  return dialog;
};

const created = async (page: Page) => {
  const { dashboard } = (await lastCall(page, CREATE)) as {
    dashboard: {
      items: Array<{ id: string; widget: { sources: unknown } }>;
    };
  };
  const sources = dashboard.items.map(({ id, widget }) => [id, widget.sources]);
  return { dashboard, sources: Object.fromEntries(sources) };
};

/** Lets the commands of a type go on until something is there. */
const finishUntil = (page: Page, type: string, wanted: Locator) =>
  expect
    .poll(async () => {
      await finishCommands(page, type);
      return (await wanted.count()) === 1 && wanted.isEnabled();
    })
    .toBe(true);

/** Whether all of it is in its width, inside too. */
const expectNoSideScroll = async (area: Locator) => {
  const [content, width] = await area.evaluate(
    ({ scrollWidth, clientWidth }) => [scrollWidth, clientWidth]
  );
  expect(content).toBeLessThanOrEqual(width);
};

test.beforeEach(async ({ page }) => {
  await openGallery(page);
});

test("a starter with its sources opens as a draft for the chosen display", async ({
  page,
}) => {
  const dialog = await askForSources(page, "My day");
  await expect(step(page)).not.toContainText("Import");
  await expect(step(page)).toContainText("Used by: Weather today");
  await choose(page, "Your calendars", "calendar.family");
  await choose(page, "Weather", "weather.home");
  expect(await callCount(page, CREATE)).toBe(0);
  await press(page, "Create dashboard");

  await expect(page.locator(".workspace-meta")).toContainText("800 × 480 px");
  await expect(step(page)).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
  const { dashboard, sources } = await created(page);
  expect(dashboard).toMatchObject({
    name: "My day",
    mode: "basic",
    status: "draft",
    language: "en",
    timeFormat: "24",
    display: {
      deviceId: "hallway",
      profileId: "custom",
      width: 800,
      height: 480,
      palette: "bwr",
    },
  });
  expect(sources).toEqual({
    agenda: { calendars: [{ id: "calendar.family" }] },
    weather: { weather: [{ id: "weather.home" }] },
    date: {},
  });
  expect(await callCount(page, CREATE)).toBe(1);
});

test("one answer fills both weather widgets of a starter", async ({ page }) => {
  await askForSources(page, "Weather");
  await expect(step(page).getByRole("group")).toHaveCount(1);
  await choose(page, "Weather", "weather.home");
  await press(page, "Create dashboard");

  await expect(page.locator(".workspace-meta")).toBeVisible();
  const weather = { weather: [{ id: "weather.home" }] };
  expect((await created(page)).sources).toMatchObject({
    today: weather,
    hours: weather,
  });
});

test("one source can stay empty", async ({ page }) => {
  await askForSources(page, "My day");
  await choose(page, "Weather", "weather.home");
  await press(page, "Create dashboard");

  await expect(page.locator(".workspace-meta")).toBeVisible();
  expect((await created(page)).sources).toMatchObject({
    agenda: { calendars: [] },
    weather: { weather: [{ id: "weather.home" }] },
  });
});

test("Skip leaves every source empty, also one that was chosen", async ({
  page,
}) => {
  await askForSources(page, "My day");
  await choose(page, "Weather", "weather.home");
  await press(page, "Skip");

  await expect(page.locator(".workspace-meta")).toBeVisible();
  expect((await created(page)).sources).toMatchObject({
    agenda: { calendars: [] },
    weather: { weather: [] },
  });
});

test("a source that nothing here fits does not stand in the way", async ({
  page,
}) => {
  await askForSources(page, "Family board");
  await expect(
    step(page).getByRole("group", { name: "To-do lists" })
  ).toContainText("You have no entity that fits");
  await press(page, "Create dashboard");

  await expect(page.locator(".workspace-meta")).toBeVisible();
});

test("a choice that is refused keeps the step with everything in it", async ({
  page,
}) => {
  const dialog = await askForSources(page, "My day");
  await choose(page, "Weather", "weather.home");
  await onCommand(page, READ, "refuse");
  await press(page, "Create dashboard");

  await expect(step(page)).toContainText("dashboard limit reached");
  await expect(step(page)).toContainText("weather.home");
  expect(await callCount(page, CREATE)).toBe(0);

  await press(page, "Cancel");
  await expect(step(page)).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await expect(failure(page)).toHaveCount(0);
});

test("a save that fails can be tried again and makes one dashboard", async ({
  page,
}) => {
  await askForSources(page, "My day");
  await onCommand(page, CREATE, "unconfirmed");
  await press(page, "Create dashboard");
  await expect(step(page)).toContainText("Try again");
  await press(page, "Create dashboard");

  await expect(page.locator(".workspace-meta")).toBeVisible();
  expect(
    await page.evaluate(() => window.__ODS_E2E__.dashboards().length)
  ).toBe(4);
});

test("Cancel and Escape go back to everything that was chosen", async ({
  page,
}) => {
  const dialog = await newDashboard(page);
  await dialog.getByRole("radio", { name: /Predefined display/ }).click();
  const display = dialog.getByRole("combobox", { name: "Display" });
  const profile = await display.locator("option").nth(4).textContent();
  await display.selectOption({ index: 4 });
  await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Hall");
  await starter(dialog, "Door sign").click();
  for (const goBack of [
    () => press(page, "Cancel"),
    () => page.keyboard.press("Escape"),
  ]) {
    await createButton(dialog).click();
    await expect(step(page)).toHaveCount(1);
    await goBack();
    await expect(step(page)).toHaveCount(0);

    await expect(starter(dialog, "Door sign")).toBeChecked();
    await expect(display.locator("option:checked")).toHaveText(String(profile));
    await expect(
      dialog.getByRole("textbox", { name: "Dashboard name" })
    ).toHaveValue("Hall");
    await expect(createButton(dialog)).toBeFocused();
  }
  expect(await callCount(page, CREATE)).toBe(0);
});

test("turning the display changes the offer, and says when the picked one is gone", async ({
  page,
}) => {
  const dialog = await newDashboard(page);
  await expect(starters(dialog).getByRole("radio")).toHaveCount(9);
  await starter(dialog, "Home overview").click();
  await dialog.getByRole("button", { name: "Turn 90° to the right" }).click();

  await expect(starter(dialog, "Empty dashboard")).toBeChecked();
  await expect(starters(dialog).getByRole("radio")).toHaveCount(7);
  await expect(dialog).toContainText(
    "“Home overview” does not fit this display."
  );
  expect(await lastCall(page, LIST)).toMatchObject({ width: 480, height: 800 });

  await starter(dialog, "My day").click();
  await expect(dialog).not.toContainText("does not fit this display");
  await dialog.getByRole("button", { name: "Turn 90° to the right" }).click();
  await expect(starters(dialog).getByRole("radio")).toHaveCount(9);
  await expect(starter(dialog, "My day")).toBeChecked();
  await createButton(dialog).click();
  await press(page, "Skip");

  await expect(page.locator(".workspace-meta")).toContainText("800 × 480 px");
  expect((await created(page)).dashboard).toMatchObject({
    display: { width: 800, height: 480, rotation: 180, deviceId: "hallway" },
  });
});

test("nothing is made of a starter for the display from before", async ({
  page,
}) => {
  const dialog = await newDashboard(page);
  await starter(dialog, "My day").click();
  await expect(createButton(dialog)).toBeEnabled();
  await onCommand(page, LIST, "wait");
  await dialog.getByRole("button", { name: "Turn 90° to the right" }).click();
  await expect(createButton(dialog)).toBeDisabled();

  await expect
    .poll(async () => {
      await finishCommands(page);
      return createButton(dialog).isEnabled();
    })
    .toBe(true);
  await createButton(dialog).click();
  await press(page, "Skip");
  await expect(page.locator(".workspace-meta")).toContainText("480 × 800 px");
});

test("a display that no starter fits still gets an empty dashboard", async ({
  page,
}) => {
  const dialog = await newDashboard(page);
  await dialog.getByRole("radio", { name: /Custom size/ }).click();
  await dialog.getByRole("spinbutton", { name: "Width" }).fill("128");
  await dialog.getByRole("spinbutton", { name: "Height" }).fill("296");

  await expect(dialog).toContainText("No starter dashboard fits this display.");
  await expect(starters(dialog).getByRole("radio")).toHaveCount(1);
  await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Slim");
  await createButton(dialog).click();
  await expect(page.locator(".workspace-meta")).toContainText("128 × 296 px");
});

test("without an answer of the backend an empty dashboard can still be made", async ({
  page,
}) => {
  await onCommand(page, LIST, "refuse");
  const dialog = await newDashboard(page);

  await expect(dialog).toContainText("could not be loaded");
  await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Bare");
  await createButton(dialog).click();
  await expect(page.locator(".workspace-meta")).toBeVisible();
});

test("an empty dashboard takes a name and one press, and asks nothing", async ({
  page,
}) => {
  const dialog = await newDashboard(page);
  await expect(starter(dialog, "Empty dashboard")).toBeChecked();
  await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Bare");
  await createButton(dialog).click();

  await expect(page.locator(".workspace-meta")).toBeVisible();
  expect(await callCount(page, READ)).toBe(0);
  expect((await created(page)).dashboard).toMatchObject({
    name: "Bare",
    mode: "advanced",
    items: [],
  });
});

test("only an empty dashboard is asked for its editor, and a starter shows its own", async ({
  page,
}) => {
  const dialog = await newDashboard(page);
  const editor = dialog.getByRole("radiogroup", { name: "Editor" });
  await editor.getByRole("radio", { name: /Basic/ }).click();
  await expect(dialog.locator("ods-layout-picker")).toHaveCount(1);

  await starter(dialog, "House check").click();
  await expect(editor).toHaveCount(0);
  await expect(dialog.locator("ods-layout-picker")).toHaveCount(0);
  await expect(starter(dialog, "House check")).toHaveAccessibleDescription(
    /^Advanced Example data Batteries to replace/
  );
  await expect(starter(dialog, "My day")).toHaveAccessibleDescription(
    /^Basic /
  );
  await expect(dialog).toContainText("call it “House check”");
  await expect(createButton(dialog)).toBeEnabled();

  await starter(dialog, "Empty dashboard").click();
  await expect(editor.getByRole("radio", { name: /Basic/ })).toBeChecked();
  await expect(createButton(dialog)).toBeDisabled();
});

test("every picture says that it shows example data", async ({ page }) => {
  const dialog = await newDashboard(page);
  await expect(starters(dialog).locator("img")).toHaveCount(8);

  const badges = starters(dialog).locator("ods-example-badge");
  await expect(badges).toHaveCount(8);
  await expect(badges.first()).toBeVisible();
  await expect(badges.first()).toHaveText("Example data");
});

test("a second press on Create dashboard asks nothing again", async ({
  page,
}) => {
  const dialog = await newDashboard(page);
  await starter(dialog, "My day").click();
  await onCommand(page, READ, "wait");
  await createButton(dialog).dblclick();
  await finishCommands(page);

  await expect(step(page)).toHaveCount(1);
  expect(await callCount(page, READ)).toBe(1);
});

test("a dialog that was closed asks for no sources and forgets the starter", async ({
  page,
}) => {
  let dialog = await newDashboard(page);
  await starter(dialog, "My day").click();
  await onCommand(page, READ, "wait");
  await createButton(dialog).click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await finishCommands(page);
  dialog = await newDashboard(page);

  await expect(step(page)).toHaveCount(0);
  await expect(starter(dialog, "Empty dashboard")).toBeChecked();
});

test("everything works with the keyboard", async ({ page }) => {
  const dialog = await newDashboard(page);
  await expect(starters(dialog).getByRole("radio")).toHaveCount(9);
  await starter(dialog, "Empty dashboard").focus();
  await page.keyboard.press("ArrowRight");
  await expect(starter(dialog, "My day")).toBeFocused();
  await expect(starter(dialog, "My day")).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(starter(dialog, "Weather")).toBeChecked();
  await createButton(dialog).focus();
  await page.keyboard.press("Enter");
  await expect(step(page)).toHaveCount(1);
  await step(page)
    .getByRole("button", { name: "Skip", exact: true })
    .press("Enter");

  await expect(page.locator(".workspace-meta")).toBeVisible();
  expect((await created(page)).dashboard).toMatchObject({ name: "Weather" });
});

test("a display that is turned while the sources are read opens no old sources", async ({
  page,
}) => {
  const dialog = await newDashboard(page);
  await starter(dialog, "My day").click();
  await onCommand(page, READ, "wait");
  await onCommand(page, LIST, "wait");
  await createButton(dialog).click();
  await dialog.getByRole("button", { name: "Turn 90° to the right" }).click();
  await finishCommands(page, READ);

  await expect.poll(() => callCount(page, READ)).toBe(1);
  await expect(createButton(dialog)).toBeDisabled();
  await expect(step(page)).toHaveCount(0);

  await finishUntil(page, LIST, createButton(dialog));
  await createButton(dialog).click();
  await finishUntil(page, READ, step(page));
  await press(page, "Skip");
  await finishUntil(page, READ, page.locator(".workspace-meta"));

  await expect(page.locator(".workspace-meta")).toContainText("480 × 800 px");
  const { file } = (await lastCall(page, READ)) as {
    file: { dashboard: unknown };
  };
  expect(file.dashboard).toMatchObject({
    display: { width: 480, height: 800 },
  });
});

test("the sources close when the starter is no longer offered", async ({
  page,
}) => {
  const dialog = await askForSources(page, "My day");
  await page.locator("ods-starter-picker").evaluate((picker) =>
    picker.dispatchEvent(
      new CustomEvent("starter-pick", {
        detail: { starter: undefined },
        bubbles: true,
        composed: true,
      })
    )
  );

  await expect(step(page)).toHaveCount(0);
  await expect(starter(dialog, "Empty dashboard")).toBeChecked();
  expect(await callCount(page, CREATE)).toBe(0);
});

test("a lost answer sends the user to the list, where the dashboard is", async ({
  page,
}) => {
  const dialog = await askForSources(page, "My day");
  await onCommand(page, CREATE, "lose");
  await press(page, "Create dashboard");

  await expect(step(page)).toContainText("may already be in the list");
  await press(page, "Cancel");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(
    page.getByRole("button", { name: "Open dashboard My day" })
  ).toHaveCount(1);
  expect(await callCount(page, CREATE)).toBe(1);
});

test("a lost answer about an empty dashboard sends the user to the list too", async ({
  page,
}) => {
  const dialog = await newDashboard(page);
  await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Bare");
  await onCommand(page, CREATE, "lose");
  await createButton(dialog).click();

  await expect(failure(page)).toContainText("may already be in the list");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(
    page.getByRole("button", { name: "Open dashboard Bare" })
  ).toHaveCount(1);
});

test("a list that cannot be loaded either is said to be old", async ({
  page,
}) => {
  const dialog = await newDashboard(page);
  await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Bare");
  await onCommand(page, CREATE, "lose");
  await onCommand(page, "opendisplay_studio/bootstrap", "refuse");
  await createButton(dialog).click();

  await expect(failure(page)).toContainText("Reload the page");
});

test("a padding that leaves no room is shown, and the starters go", async ({
  page,
}) => {
  const dialog = await newDashboard(page);
  const padding = dialog.getByRole("spinbutton", { name: /padding/i });
  await dialog.getByText("Advanced display options").click();
  await padding.fill("100");
  await starter(dialog, "My day").click();
  await expect(padding).toHaveCount(0);
  await dialog
    .getByRole("combobox", { name: "Device" })
    .selectOption({ label: "Kitchen e-paper · 296 × 128" });

  await expect(starter(dialog, "Empty dashboard")).toBeChecked();
  await expect(starters(dialog).getByRole("radio")).toHaveCount(1);
  await expect(dialog).toContainText("Choose 63 pixels or less.");
  await expect(padding).toBeVisible();

  await padding.fill("0");
  await expect(dialog).not.toContainText("63 pixels");
  await expect(starter(dialog, "Door sign")).toBeVisible();
});

test("the padding is shown for a basic dashboard too when it is in the way", async ({
  page,
}) => {
  const dialog = await newDashboard(page);
  await dialog.getByText("Advanced display options").click();
  const padding = dialog.getByRole("spinbutton", { name: /padding/i });
  await padding.fill("100");
  await dialog
    .getByRole("radiogroup", { name: "Editor" })
    .getByRole("radio", { name: /Basic/ })
    .click();
  await expect(padding).toHaveCount(0);
  await dialog
    .getByRole("combobox", { name: "Device" })
    .selectOption({ label: "Kitchen e-paper · 296 × 128" });

  await expect(padding).toBeVisible();
});

test("a starter that is picked stays while a size is typed", async ({
  page,
}) => {
  const dialog = await newDashboard(page);
  await dialog.getByText("Advanced display options").click();
  await dialog.getByRole("spinbutton", { name: /padding/i }).fill("10");
  await dialog.getByRole("radio", { name: /Custom size/ }).click();
  await starter(dialog, "My day").click();
  const width = dialog.getByRole("spinbutton", { name: "Width" });
  await width.fill("6");
  await expect(createButton(dialog)).toBeDisabled();
  await width.fill("640");

  await expect(createButton(dialog)).toBeEnabled();
  await expect(starter(dialog, "My day")).toBeChecked();
});

/** A picked starter, on a custom size with a padding that small widths have no room for. */
const pickWithPadding = async (page: Page): Promise<Locator> => {
  const dialog = await newDashboard(page);
  await dialog.getByText("Advanced display options").click();
  await dialog.getByRole("spinbutton", { name: /padding/i }).fill("40");
  await dialog.getByRole("radio", { name: /Custom size/ }).click();
  await starter(dialog, "My day").click();
  return dialog;
};

test("a starter comes back after a width that was typed digit by digit", async ({
  page,
}) => {
  const dialog = await pickWithPadding(page);
  const width = dialog.getByRole("spinbutton", { name: "Width" });
  await typeInto(page, width, "79");
  await expect(starter(dialog, "Empty dashboard")).toBeChecked();
  await expect(createButton(dialog)).toBeDisabled();
  await width.press("2");

  await expect(starter(dialog, "My day")).toBeChecked();
  await expect(dialog).not.toContainText("does not fit this display");
  await expect(createButton(dialog)).toBeEnabled();
});

test("a starter does not come back after an empty dashboard was picked", async ({
  page,
}) => {
  const dialog = await pickWithPadding(page);
  const width = dialog.getByRole("spinbutton", { name: "Width" });
  await typeInto(page, width, "79");
  await starter(dialog, "Empty dashboard").click();
  await typeInto(page, width, "792");

  await expect(starter(dialog, "My day")).toBeVisible();
  await expect(starter(dialog, "Empty dashboard")).toBeChecked();
});

for (const mode of ["Basic", "Advanced"]) {
  test(`a wrong padding is corrected with the keyboard in ${mode}`, async ({
    page,
  }) => {
    const dialog = await newDashboard(page);
    const padding = dialog.getByRole("spinbutton", { name: /padding/i });
    const device = dialog.getByRole("combobox", { name: "Device" });
    await dialog.getByText("Advanced display options").click();
    await padding.fill("100");
    await dialog
      .getByRole("radiogroup", { name: "Editor" })
      .getByRole("radio", { name: new RegExp(mode) })
      .click();
    await device.selectOption("kitchen");
    await expect(dialog).toContainText("Choose 63 pixels or less.");

    await typeInto(page, padding, "20");
    await expect(padding).toBeFocused();
    await expect(dialog).not.toContainText("63 pixels");
    await typeInto(page, padding, "70");
    await expect(dialog).toContainText("Choose 63 pixels or less.");
    await typeInto(page, padding, "8");

    if (mode === "Advanced") return;
    await device.selectOption("hallway");
    await expect(padding).toHaveCount(0);
  });
}

test("the padding stays when a starter comes back while it is corrected", async ({
  page,
}) => {
  const dialog = await newDashboard(page);
  const padding = dialog.getByRole("spinbutton", { name: /padding/i });
  await dialog.getByText("Advanced display options").click();
  await padding.fill("100");
  await starter(dialog, "Door sign").click();
  await dialog
    .getByRole("combobox", { name: "Device" })
    .selectOption("kitchen");
  await expect(starter(dialog, "Empty dashboard")).toBeChecked();
  await typeInto(page, padding, "1");
  await expect(starter(dialog, "Door sign")).toBeChecked();
  await expect(padding).toBeFocused();
  await padding.press("0");

  await expect(padding).toHaveValue("10");
  await expect(createButton(dialog)).toBeEnabled();
});

test("a search does not hide the dashboard to look for after a lost answer", async ({
  page,
}) => {
  const search = page.getByRole("searchbox", { name: "Search dashboards" });
  await search.fill("Hallway");
  const dialog = await newDashboard(page);
  await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Bare");
  await onCommand(page, CREATE, "lose");
  await createButton(dialog).click();
  await expect(failure(page)).toContainText("may already be in the list");
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await expect(search).toHaveValue("");
  await expect(
    page.getByRole("button", { name: "Open dashboard Bare" })
  ).toBeVisible();
});

test("the sources cannot change while the dashboard is made, and stay after a failure", async ({
  page,
}) => {
  await askForSources(page, "My day");
  await choose(page, "Weather", "weather.home");
  await onCommand(page, CREATE, "late-refusal");
  await press(page, "Create dashboard");
  const picker = step(page)
    .getByRole("group", { name: "Weather", exact: true })
    .getByRole("button", { name: "Your entity", exact: true });
  await expect(picker).toBeDisabled();
  await expect(step(page).getByRole("button", { name: "Clear" })).toHaveCount(
    0
  );

  await finishUntil(
    page,
    CREATE,
    step(page).getByText("may already be in the list")
  );
  await expect(picker.first()).toBeEnabled();
  await expect(picker.first()).toHaveText("weather.home");
});

test("the hint has the name that the dashboard gets", async ({ page }) => {
  await askForSources(page, "My day");
  await press(page, "Skip");
  await expect(page.locator(".workspace-meta")).toBeVisible();
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();

  const dialog = await newDashboard(page);
  const name = dialog.getByRole("textbox", { name: "Dashboard name" });
  await expect(name).toHaveJSProperty("required", true);
  await starter(dialog, "My day").click();
  await expect(dialog).toContainText("call it “My day copy”");
  await expect(name).toHaveJSProperty("required", false);
  await createButton(dialog).click();
  await press(page, "Skip");

  await expect(page.locator(".workspace-meta")).toBeVisible();
  expect((await created(page)).dashboard).toMatchObject({
    name: "My day copy",
  });
});

for (const { code, text } of [
  { code: "entity_does_not_fit", text: "does not fit everything that uses it" },
  { code: "too_many_choices", text: "does not fit everything that uses it" },
  { code: "entity_not_here", text: "is no longer in Home Assistant" },
]) {
  test(`${code} is said in the words of the user`, async ({ page }) => {
    await askForSources(page, "My day");
    await choose(page, "Weather", "weather.home");
    await onCommand(page, READ, { code });
    await press(page, "Create dashboard");

    await expect(step(page)).toContainText(text);
    await expect(step(page)).toContainText("weather.home");
    await expect(step(page)).not.toContainText("words of the backend");
  });
}

test("a second press on the last Create makes one dashboard", async ({
  page,
}) => {
  await askForSources(page, "My day");
  await onCommand(page, CREATE, "wait");
  await step(page)
    .getByRole("button", { name: "Create dashboard", exact: true })
    .dblclick();
  await finishUntil(page, CREATE, page.locator(".workspace-meta"));

  expect(await callCount(page, CREATE)).toBe(1);
});

test.describe("on a narrow screen", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  for (const { language, add, title, name, create } of [
    {
      language: "en",
      add: "New dashboard",
      title: "New dashboard",
      name: "House check",
      create: "Create dashboard",
    },
    {
      language: "de",
      add: "Neues Dashboard",
      title: "Neues Dashboard",
      name: "Haus-Check",
      create: "Dashboard erstellen",
    },
    {
      language: "pl",
      add: "Nowy dashboard",
      title: "Nowy dashboard",
      name: "Kontrola domu",
      create: "Utwórz dashboard",
    },
  ]) {
    test(`the starters and their sources fit the width in ${language}`, async ({
      page,
    }) => {
      await page.goto(`/?lang=${language}`);
      await page.getByRole("button", { name: add, exact: true }).click();
      const dialog = page.getByRole("dialog", { name: title, exact: true });
      const tiles = dialog.locator("ods-starter-picker");
      await expect(tiles.getByRole("radio")).toHaveCount(9);
      await expectNoSideScroll(dialog);
      await expectNoSideScroll(tiles.getByRole("radiogroup"));

      await tiles.getByRole("radio", { name, exact: true }).click();
      await dialog.getByRole("button", { name: create, exact: true }).click();
      const sources = step(page).locator(".dialog");
      const box = await sources.boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(360);
      await expectNoSideScroll(sources);
      await expectNoSideScroll(page.locator("html"));
    });
  }
});

test("the starters come in the language of the user", async ({ page }) => {
  await page.goto("/?lang=de");
  await page
    .getByRole("button", { name: "Neues Dashboard", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Neues Dashboard" });
  await dialog.getByRole("radio", { name: "Mein Tag", exact: true }).click();
  await dialog.getByRole("button", { name: "Dashboard erstellen" }).click();

  await expect(step(page)).toContainText("Wähle deine Quellen");
  await expect(
    step(page).getByRole("group", { name: "Deine Kalender" })
  ).toBeVisible();
  await step(page).getByRole("button", { name: "Dashboard erstellen" }).click();
  await expect(page.locator(".workspace-meta")).toBeVisible();
  expect((await created(page)).dashboard).toMatchObject({
    name: "Mein Tag",
    language: "de",
  });
});
