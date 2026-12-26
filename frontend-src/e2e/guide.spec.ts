import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  callCount,
  expectFocusStaysIn,
  finishCommands,
  lastCall,
  onCommand,
  openDashboard,
  openDashboardMenu,
} from "./helpers";

/** The guided start: a display, a starter with its sources, and one confirmation. */

const READ = "opendisplay_studio/read_dashboard_file";
const STARTERS = "opendisplay_studio/list_starters";
const DEVICES = "opendisplay_studio/list_devices";
const DRAW = "opendisplay_studio/preview_sending";
const CREATE = "opendisplay_studio/create_dashboard";
const SEND = "opendisplay_studio/send_to_device";

interface Start {
  dashboards?: "none" | "demo";
  devices?: string[];
  unavailable?: string[];
  address?: string;
}

/** Opens Studio as somebody finds it who has no dashboards yet, unless it says otherwise. */
const start = async (
  page: Page,
  {
    dashboards = "none",
    devices = ["hallway"],
    unavailable = [],
    address = "/",
  }: Start = {}
) => {
  await page.addInitScript(
    ([isEmpty, ids, names]) => {
      window.__ODS_PROMO__ = {
        ...(isEmpty && { dashboards: [] }),
        devices: ids,
        unavailable: names,
      };
    },
    [dashboards === "none", devices, unavailable] as const
  );
  await page.goto(address);
};

const guide = (page: Page) => page.locator("ods-guide-dialog");

const heading = (page: Page) => guide(page).getByRole("heading", { level: 2 });

const button = (page: Page, name: string): Locator =>
  guide(page).getByRole("button", { name, exact: true });

const press = (page: Page, name: string) => button(page, name).click();

const starter = (page: Page, name: string) =>
  guide(page).getByRole("radio", { name, exact: true });

const status = (page: Page) => guide(page).locator(".status");

const emptyList = (page: Page) =>
  page.getByRole("button", { name: "Set up your display", exact: true });

/** The step is there, and its heading has the focus so that it is read out. */
const expectStep = async (page: Page, step: number, title: string) => {
  await expect(heading(page)).toHaveText(
    new RegExp(`Step ${step} of 3\\s+${title}`)
  );
  await expect(heading(page)).toBeFocused();
};

/** The open list of a field. Once it is gone, the field has its value and the focus. */
const entityList = (page: Page) =>
  guide(page).locator("ods-import-entities dialog");

const choose = async (page: Page, slot: string, entity: string) => {
  await guide(page)
    .getByRole("group", { name: slot, exact: true })
    .getByRole("button", { name: "Your entity", exact: true })
    .last()
    .click();
  await guide(page).getByRole("option", { name: entity, exact: true }).click();
  await expect(entityList(page)).toHaveCount(0);
};

const showStarters = async (page: Page) => {
  await expectStep(page, 1, "Pick your display");
  await press(page, "Next");
  await expectStep(page, 2, "Pick what it shows");
};

const showSources = async (page: Page) => {
  await showStarters(page);
  await expect(starter(page, "My day")).toBeChecked();
  await press(page, "Next");
  await expectStep(page, 2, "Choose your sources");
};

/** Goes on to the last step without a source. */
const showSending = async (page: Page) => {
  await showSources(page);
  await press(page, "Skip");
  await expectStep(page, 3, "Send it");
  await expect(button(page, "Send to Hallway display")).toBeEnabled();
};

const calls = (page: Page, ...types: string[]) =>
  page.evaluate(
    (wanted) =>
      window.__ODS_E2E__.calls().filter(({ type }) => wanted.includes(type)),
    types
  );

interface StoredDashboard {
  id: string;
  name: string;
  status: string;
  display: Record<string, unknown>;
  items: Array<{ id: string; widget: { sources: unknown } }>;
}

const stored = (page: Page) =>
  page.evaluate(() => window.__ODS_E2E__.dashboards()) as unknown as Promise<
    StoredDashboard[]
  >;

/** What became of a dashboard whose guide is closed. */
const news = (page: Page) => page.locator("ods-app .guide-news");

/** The part of the page that has the focus while no dialog is open. */
const focusedElement = (page: Page) =>
  page.evaluate(
    () => document.activeElement?.shadowRoot?.activeElement?.localName ?? "none"
  );

const openNew = async (page: Page) => {
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  return page.getByRole("dialog", { name: "New dashboard", exact: true });
};

/** Opens the guide where there is a dashboard already. */
const openGuideFromNew = async (page: Page) => {
  const dialog = await openNew(page);
  await dialog.getByRole("button", { name: "Guide me" }).click();
  await expect(dialog).toHaveCount(0);
};

const sourcesOf = ({ items }: StoredDashboard) =>
  Object.fromEntries(items.map(({ id, widget }) => [id, widget.sources]));

test.describe("the way to the first dashboard", () => {
  test("stores it as ready for its display and sends it, all without typing", async ({
    page,
  }) => {
    await start(page);
    await showSources(page);
    await choose(page, "Your calendars", "calendar.family");
    await choose(page, "Weather", "weather.home");
    await press(page, "Next");
    await expectStep(page, 3, "Send it");
    await expect(guide(page)).toContainText("My day");
    await expect(guide(page)).toContainText(
      "Goes to Hallway display. It replaces what is on the display now."
    );
    await expect(guide(page)).not.toContainText("no source yet");
    await expect(
      guide(page).locator("ods-display-preview .picture")
    ).toBeVisible();
    expect(await calls(page, CREATE, SEND)).toEqual([]);

    await press(page, "Send to Hallway display");

    await expectStep(page, 3, "Your dashboard is saved");
    await expect(guide(page)).toContainText("The picture is on the display");
    const [created, sent, ...others] = await calls(page, CREATE, SEND);
    expect(others).toEqual([]);
    expect(created).toMatchObject({
      type: CREATE,
      dashboard: {
        name: "My day",
        mode: "basic",
        status: "ready",
        language: "en",
        display: {
          deviceId: "hallway",
          width: 800,
          height: 480,
          palette: "bwr",
        },
      },
    });
    const [dashboard, ...rest] = await stored(page);
    expect(rest).toEqual([]);
    expect(sent).toEqual({ type: SEND, dashboard });
    expect(sourcesOf(dashboard)).toMatchObject({
      agenda: { calendars: [{ id: "calendar.family" }] },
      weather: { weather: [{ id: "weather.home" }] },
    });

    await press(page, "Done");
    await expect(guide(page)).toHaveCount(0);
    await expect(page.getByText("1 dashboard", { exact: true })).toBeVisible();
  });

  test("shows what the display would get, and not example data", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);

    const { dashboard } = (await lastCall(page, DRAW)) as {
      dashboard: Record<string, unknown>;
    };
    expect(dashboard).toMatchObject({ name: "My day" });
    await expect(guide(page).locator("ods-example-badge")).toHaveCount(0);
  });

  test("ends in the editor when asked to", async ({ page }) => {
    await start(page);
    await showSending(page);
    await press(page, "Send to Hallway display");
    await press(page, "Open in the editor");

    await expect(guide(page)).toHaveCount(0);
    await expect(page.locator(".workspace-meta")).toContainText("800 × 480 px");
  });

  test("does not claim that a sleeping display has the picture", async ({
    page,
  }) => {
    await start(page, { address: "/?asleep" });
    await showSending(page);
    await press(page, "Send to Hallway display");

    await expect(guide(page)).toContainText("The display is asleep");
    await expect(guide(page)).toContainText("goes out when it wakes up");
    await expect(guide(page)).not.toContainText("is on the display");
  });
});

test.describe("a skip", () => {
  test("of the display goes on with a size and keeps a draft", async ({
    page,
  }) => {
    await start(page);
    await expectStep(page, 1, "Pick your display");
    await press(page, "Continue without a display");
    await expectStep(page, 2, "Pick what it shows");
    await expect(guide(page)).not.toContainText("Hallway display");
    await expect(button(page, "Next")).toBeEnabled();
    await press(page, "Next");
    await press(page, "Skip");
    await expectStep(page, 3, "Save it");
    await expect(guide(page)).toContainText("It will be saved as a draft.");
    await expect(button(page, "Keep as draft")).toHaveCount(1);
    await expect(
      guide(page).getByRole("button", { name: /^Send/ })
    ).toHaveCount(0);
    await press(page, "Keep as draft");

    await expect(page.locator(".workspace-meta")).toBeVisible();
    const [dashboard] = await stored(page);
    expect(dashboard).toMatchObject({
      status: "draft",
      display: { deviceId: null },
    });
    expect(await callCount(page, SEND)).toBe(0);
  });

  test("of the starter opens the new dashboard for this display", async ({
    page,
  }) => {
    await start(page, { devices: ["hallway", "kitchen"] });
    await expectStep(page, 1, "Pick your display");
    await guide(page)
      .getByRole("combobox", { name: "Device" })
      .selectOption("kitchen");
    await press(page, "Next");
    await press(page, "Start with an empty dashboard");

    await expect(guide(page)).toHaveCount(0);
    const dialog = page.getByRole("dialog", { name: "New dashboard" });
    await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Bare");
    await dialog.getByRole("button", { name: "Create dashboard" }).click();
    await expect(page.locator(".workspace-meta")).toContainText("296 × 128 px");
    expect((await stored(page))[0]).toMatchObject({
      status: "draft",
      items: [],
      display: { deviceId: "kitchen" },
    });
  });

  test("of one source leaves only that one empty", async ({ page }) => {
    await start(page);
    await showSources(page);
    await choose(page, "Weather", "weather.home");
    await press(page, "Next");

    await expect(guide(page)).toContainText(
      "These have no source yet and ask for one on the display: Agenda"
    );
    await press(page, "Send to Hallway display");
    await expect(guide(page)).toContainText(
      "The display asks for sources for: Agenda"
    );
    expect(sourcesOf((await stored(page))[0])).toMatchObject({
      agenda: { calendars: [] },
      weather: { weather: [{ id: "weather.home" }] },
    });
  });

  test("of all sources also forgets the chosen one, and leads back to them", async ({
    page,
  }) => {
    await start(page);
    await showSources(page);
    await choose(page, "Weather", "weather.home");
    await press(page, "Skip");
    await expectStep(page, 3, "Send it");
    await press(page, "Choose sources");

    await expectStep(page, 2, "Choose your sources");
    await expect(guide(page)).not.toContainText("weather.home");
    await choose(page, "Weather", "weather.home");
    await press(page, "Next");
    await expect(guide(page)).toContainText("on the display: Agenda");
  });

  test("of the sending keeps a draft for the display and opens it", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await press(page, "Keep as draft");

    await expect(page.locator(".workspace-meta")).toContainText("800 × 480 px");
    await expect(guide(page)).toHaveCount(0);
    expect(await stored(page)).toMatchObject([
      { status: "draft", display: { deviceId: "hallway" } },
    ]);
    expect(await callCount(page, SEND)).toBe(0);
  });
});

test.describe("without a display", () => {
  test("it says how to add one, and finds it after another look", async ({
    page,
  }) => {
    await start(page, { devices: [] });
    await expectStep(page, 1, "Pick your display");
    await expect(guide(page)).toContainText("Studio found no display.");
    await expect(
      guide(page).getByRole("link", { name: "Open integrations" })
    ).toHaveAttribute("href", "/config/integrations/dashboard");
    await expect(button(page, "Next")).toHaveCount(0);
    await press(page, "Look again");
    await expect(status(page)).toHaveText("No new display was found.");

    await page.evaluate(() => window.__ODS_E2E__.setDevices(["kitchen"], []));
    await press(page, "Look again");
    await expect(guide(page)).not.toContainText("Studio found no display.");
    await expectStep(page, 1, "Pick your display");
    await expect(status(page)).toHaveText("Found: Kitchen e-paper");
    await expect(
      guide(page).getByRole("combobox", { name: "Device" })
    ).toHaveValue("kitchen");
    await press(page, "Next");
    await expect(guide(page)).toContainText("For Kitchen e-paper, 296 × 128");
  });

  test("a size leads to a draft", async ({ page }) => {
    await start(page, { devices: [] });
    await guide(page)
      .getByRole("combobox", { name: "Display" })
      .selectOption({ index: 4 });
    await press(page, "Continue without a display");
    await press(page, "Next");
    await press(page, "Skip");
    await press(page, "Keep as draft");

    await expect(page.locator(".workspace-meta")).toBeVisible();
    expect(await stored(page)).toMatchObject([
      { status: "draft", display: { deviceId: null } },
    ]);
    expect((await stored(page))[0].display.profileId).not.toBe("custom");
  });

  test("one that cannot be reached is named, with more than sleep as a reason", async ({
    page,
  }) => {
    await start(page, { devices: [], unavailable: ["Garage"] });
    await expect(guide(page)).toContainText(
      "Home Assistant cannot reach Garage now. If the display is asleep, wake it and look again. " +
        "If that does not help, see what Home Assistant says about it."
    );
    await expect(guide(page)).not.toContainText("found no display");
    await expect(
      guide(page).getByRole("link", { name: "Open integrations" })
    ).toBeVisible();
  });

  test("one that cannot be reached is named beside those that can", async ({
    page,
  }) => {
    await start(page, { unavailable: ["Garage"] });
    await expect(guide(page)).toContainText("cannot reach Garage now");
    await expect(button(page, "Next")).toBeEnabled();
    await page.evaluate(() =>
      window.__ODS_E2E__.setDevices(["hallway", "kitchen"], [])
    );
    await press(page, "Look again");

    await expect(guide(page)).not.toContainText("Garage");
    await expectStep(page, 1, "Pick your display");
    await expect(status(page)).toHaveText("Found: Kitchen e-paper");
    await expect(
      guide(page).getByRole("combobox", { name: "Device" })
    ).toHaveValue("hallway");
  });

  test("no answer about the displays leaves the way with a size", async ({
    page,
  }) => {
    await start(page, { unavailable: ["Garage"] });
    await expect(button(page, "Next")).toBeEnabled();
    await onCommand(page, DEVICES, "refuse");
    await press(page, "Look again");

    await expect(guide(page)).toContainText("Studio found no display.");
    await expect(button(page, "Continue without a display")).toBeEnabled();
    await expect(button(page, "Next")).toHaveCount(0);
  });
});

test.describe("when no answer comes", () => {
  for (const name of ["Send to Hallway display", "Keep as draft"]) {
    test(`to the save of ${name}, the guide ends at the list`, async ({
      page,
    }) => {
      await start(page);
      await showSending(page);
      await onCommand(page, CREATE, "lose");
      await press(page, name);

      await expect(guide(page)).toHaveCount(0);
      await expect(news(page)).toContainText(
        "No answer came when “My day” was saved, and nothing was sent."
      );
      await expect(
        page.getByRole("button", { name: "Open dashboard My day" })
      ).toBeVisible();
      expect(await stored(page)).toHaveLength(1);
      expect(await callCount(page, SEND)).toBe(0);
      await expect.poll(() => focusedElement(page)).toBe("ods-gallery");
    });
  }

  test("to the save and the list, it names what may be stored", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await onCommand(page, CREATE, "lose");
    await onCommand(page, "opendisplay_studio/bootstrap", "refuse");
    await press(page, "Send to Hallway display");

    await expect(guide(page)).toHaveCount(0);
    await expect(news(page)).toContainText(
      "No answer came when “My day” was saved, and nothing was sent. " +
        "The list of dashboards could not be loaded either. Reload the page and look there before you start again."
    );
    expect(await callCount(page, SEND)).toBe(0);
  });

  test("to a save after the guide was closed, the next one starts from the beginning", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await onCommand(page, CREATE, "drop");
    await onCommand(page, CREATE, "wait");
    await press(page, "Send to Hallway display");
    await expect(status(page)).toHaveText("Saving…");
    await page.keyboard.press("Escape");
    await expect(guide(page)).toHaveCount(0);
    await finishCommands(page);

    await expect(news(page)).toContainText("No answer came when “My day”");
    await emptyList(page).click();
    await expectStep(page, 1, "Pick your display");
  });

  test("to the send, it does not claim that nothing was sent", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await onCommand(page, SEND, "lose");
    await press(page, "Send to Hallway display");

    await expectStep(page, 3, "Saved, and maybe sent");
    await expect(guide(page).getByRole("alert")).toHaveText(
      "The dashboard is saved, but no answer came after it was sent. " +
        "The picture may already be on its way. Look at the display before you send it again."
    );
    await expect(guide(page)).not.toContainText("Connection lost");
    await expect(button(page, "Done")).toHaveAttribute("appearance", "filled");
    await expect(button(page, "Try again")).toHaveAttribute(
      "appearance",
      "plain"
    );
    await press(page, "Try again");
    await expectStep(page, 3, "Your dashboard is saved");
    expect(await stored(page)).toHaveLength(1);
  });

  test("to the send after the guide was closed, the page says the same", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await onCommand(page, SEND, "late-refusal");
    await press(page, "Send to Hallway display");
    await expect(status(page)).toContainText("Sending");
    await page.keyboard.press("Escape");
    await expect.poll(() => callCount(page, SEND)).toBe(1);
    await finishCommands(page);

    await expect(news(page)).toContainText(
      "“My day”: The dashboard is saved, but no answer came"
    );
    await expect(news(page)).not.toContainText("Connection lost");
  });
});

test.describe("when something fails", () => {
  test("a save keeps the step, and nothing is sent", async ({ page }) => {
    await start(page);
    await showSending(page);
    await onCommand(page, CREATE, "unconfirmed");
    await press(page, "Send to Hallway display");

    await expect(guide(page).getByRole("alert")).toContainText("Try again");
    await expectStep(page, 3, "Send it");
    expect(await calls(page, SEND)).toEqual([]);
    expect(await stored(page)).toEqual([]);

    await press(page, "Send to Hallway display");
    await expectStep(page, 3, "Your dashboard is saved");
    expect(await stored(page)).toHaveLength(1);
    expect(await callCount(page, SEND)).toBe(1);
  });

  test("a send leaves the dashboard, and another try stores nothing new", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await page.evaluate(() => window.__ODS_E2E__.refuseSends());
    await press(page, "Send to Hallway display");

    await expectStep(page, 3, "Saved, but not sent");
    await expect(guide(page).getByRole("alert")).toContainText(
      "The display refused it"
    );
    await expect(button(page, "Back")).toHaveCount(0);
    await expect(button(page, "Keep as draft")).toHaveCount(0);
    await press(page, "Try again");
    await expectStep(page, 3, "Saved, but not sent");
    await page.evaluate(() => window.__ODS_E2E__.acceptSends());
    await press(page, "Try again");

    await expectStep(page, 3, "Your dashboard is saved");
    expect(await callCount(page, CREATE)).toBe(1);
    const [dashboard, ...others] = await stored(page);
    expect(others).toEqual([]);
    expect(dashboard).toMatchObject({
      status: "ready",
      display: { deviceId: "hallway" },
    });
    expect(await calls(page, SEND)).toEqual(
      Array(3).fill({ type: SEND, dashboard })
    );
  });

  test("a picture that cannot be drawn is not sent, but can be kept", async ({
    page,
  }) => {
    await start(page);
    await showSources(page);
    await onCommand(page, DRAW, "drop");
    await press(page, "Skip");

    await expect(guide(page).getByRole("alert")).toBeVisible();
    await expect(button(page, "Keep as draft")).toBeEnabled();
    await expect(button(page, "Send to Hallway display")).toBeDisabled();
    await press(page, "Try again");
    await expect(button(page, "Send to Hallway display")).toBeEnabled();
    await expect(guide(page).getByRole("alert")).toHaveCount(0);
  });

  test("a refused source is said there, with everything kept", async ({
    page,
  }) => {
    await start(page);
    await showSources(page);
    await choose(page, "Weather", "weather.home");
    await onCommand(page, READ, "refuse");
    await press(page, "Next");

    await expect(guide(page).getByRole("alert")).toContainText(
      "dashboard limit reached"
    );
    await expect(guide(page)).toContainText("weather.home");
    await expect(heading(page)).toContainText("Choose your sources");
  });
});

test.describe("a press too many", () => {
  test("stores and sends once", async ({ page }) => {
    await start(page);
    await showSending(page);
    await onCommand(page, CREATE, "wait");
    await button(page, "Send to Hallway display").dblclick();
    await expect(status(page)).toHaveText("Saving…");
    await finishCommands(page);

    await expectStep(page, 3, "Your dashboard is saved");
    expect(await callCount(page, CREATE)).toBe(1);
    expect(await callCount(page, SEND)).toBe(1);
  });

  test("on Next asks for the sources once", async ({ page }) => {
    await start(page);
    await showStarters(page);
    await expect(starter(page, "My day")).toBeChecked();
    await onCommand(page, READ, "wait");
    await button(page, "Next").dblclick();
    await finishCommands(page);

    await expectStep(page, 2, "Choose your sources");
    expect(await callCount(page, READ)).toBe(1);
  });

  test("on Next or Skip does not send or save, although such a button takes its place", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    for (const name of ["Send to Hallway display", "Keep as draft"]) {
      await button(page, name).dispatchEvent("click", { detail: 2 });
    }
    await button(page, "Back").click();

    await expectStep(page, 2, "Choose your sources");
    expect(await calls(page, CREATE, SEND)).toEqual([]);
  });
});

test.describe("closing it", () => {
  test("while it sends does not stop it, and the list says how it ended", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await onCommand(page, SEND, "wait");
    await press(page, "Send to Hallway display");
    await expect(status(page)).toContainText("Sending to Hallway display");
    await expect(button(page, "Back")).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(guide(page)).toHaveCount(0);
    await expect(page.getByText("1 dashboard", { exact: true })).toBeVisible();
    await finishCommands(page);

    await expect(
      page.getByText("“My day”: The picture is on the display")
    ).toBeVisible();
    expect(await stored(page)).toMatchObject([{ status: "ready" }]);
  });

  test("while it sends does not hide that the display refused", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await page.evaluate(() => window.__ODS_E2E__.refuseSends());
    await onCommand(page, SEND, "wait");
    await press(page, "Send to Hallway display");
    await expect(status(page)).toContainText("Sending to Hallway display");
    await page.keyboard.press("Escape");
    await finishCommands(page);

    await expect(news(page)).toHaveAttribute("alert-type", "error");
    await expect(news(page)).toContainText(
      "“My day” is saved, but was not sent: The display refused it"
    );
  });

  test("while it sends to a sleeping display leaves its outcome to be read", async ({
    page,
  }) => {
    await page.clock.install();
    await start(page, { address: "/?asleep" });
    await showSending(page);
    await onCommand(page, SEND, "wait");
    await press(page, "Send to Hallway display");
    await expect(status(page)).toContainText("Sending");
    await page.keyboard.press("Escape");
    await expect(guide(page)).toHaveCount(0);
    await finishCommands(page);

    await expect(news(page)).toContainText("“My day”: The display is asleep");
    await expect(news(page)).not.toHaveAttribute("alert-type", "success");
    await page.clock.runFor(6000);
    await expect(news(page)).toBeVisible();
    await news(page).getByRole("button", { name: "Dismiss alert" }).click();
    await expect(news(page)).toHaveCount(0);
  });

  test("and going to the settings does not hide how it ended", async ({
    page,
  }) => {
    await page.clock.install();
    await start(page);
    await showSending(page);
    await onCommand(page, SEND, "wait");
    await press(page, "Send to Hallway display");
    await expect(status(page)).toContainText("Sending");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Open settings" }).click();
    await expect(
      page.getByRole("heading", { name: "Settings", exact: true })
    ).toBeVisible();
    await finishCommands(page);
    await expect.poll(() => callCount(page, SEND)).toBe(1);
    await page.clock.runFor(6000);
    await page.getByRole("button", { name: "Back to dashboards" }).click();

    await expect(news(page)).toHaveText(
      /“My day”: The picture is on the display/
    );
  });

  test("while it saves goes on, and it opens again at the same place", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await onCommand(page, CREATE, "wait");
    await press(page, "Send to Hallway display");
    await expect(status(page)).toHaveText("Saving…");
    await page.keyboard.press("Escape");
    await expect(guide(page)).toHaveCount(0);
    // Another display does not lead back to the first step while it is saved for this one.
    await page.evaluate(() => window.__ODS_E2E__.setDevices(["kitchen"], []));
    await emptyList(page).click();
    await expect(status(page)).toHaveText("Saving…");
    await expect(heading(page)).toContainText("Send it");
    expect(await callCount(page, DRAW)).toBe(1);
    await finishCommands(page);

    await expectStep(page, 3, "Your dashboard is saved");
    expect(await stored(page)).toHaveLength(1);
    expect(await callCount(page, SEND)).toBe(1);
  });

  test("while it saves and staying away leaves a new guide for later", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await onCommand(page, CREATE, "wait");
    await press(page, "Send to Hallway display");
    await expect(status(page)).toHaveText("Saving…");
    await page.keyboard.press("Escape");
    await finishCommands(page);
    await expect(news(page)).toContainText("“My day”:");
    // The empty list goes on with a guide that was closed; this one is over.
    const menu = await openDashboardMenu(page, "My day");
    await menu.getByRole("menuitem", { name: /Delete/ }).click();
    await page
      .getByRole("dialog", { name: "Delete dashboard?", exact: true })
      .getByRole("button", { name: "Delete dashboard", exact: true })
      .click();
    await emptyList(page).click();

    await expectStep(page, 1, "Pick your display");
  });

  test("while it saves does not mix it up with the next guide", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await onCommand(page, CREATE, "wait");
    await press(page, "Send to Hallway display");
    await expect(status(page)).toHaveText("Saving…");
    await page.keyboard.press("Escape");
    await openGuideFromNew(page);
    await showStarters(page);
    await finishCommands(page);

    await expect(news(page)).toContainText(
      "“My day”: The picture is on the display"
    );
    expect(await stored(page)).toHaveLength(1);
    await press(page, "Next");
    await press(page, "Skip");
    await expect(button(page, "Send to Hallway display")).toBeEnabled();
  });

  test("while it saves does not hide that this failed", async ({ page }) => {
    await start(page);
    await showSending(page);
    await onCommand(page, CREATE, "refuse");
    await onCommand(page, CREATE, "wait");
    await press(page, "Send to Hallway display");
    await expect(status(page)).toHaveText("Saving…");
    await page.keyboard.press("Escape");
    await expect(guide(page)).toHaveCount(0);
    await finishCommands(page);

    await expect(news(page)).toHaveAttribute("alert-type", "error");
    await expect(news(page)).toContainText(
      "“My day” was not saved. Open the guide to try again. The reason: dashboard limit reached"
    );
    await emptyList(page).click();
    await expectStep(page, 3, "Send it");
    await expect(news(page)).toHaveCount(0);
    await expect(button(page, "Send to Hallway display")).toBeEnabled();
    await expect(guide(page).getByRole("alert")).toHaveText(
      "dashboard limit reached"
    );
    expect(await callCount(page, SEND)).toBe(0);
  });

  test("a save that fails then leaves no word of that after the next try", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await onCommand(page, CREATE, "unconfirmed");
    await onCommand(page, CREATE, "wait");
    await press(page, "Send to Hallway display");
    await expect(status(page)).toHaveText("Saving…");
    await page.keyboard.press("Escape");
    await expect(guide(page)).toHaveCount(0);
    await finishCommands(page);
    await expect(news(page)).toContainText(
      "“My day” was not saved. Open the guide to try again."
    );
    await expect(news(page)).not.toContainText("edits");
    await emptyList(page).click();
    await expect(button(page, "Send to Hallway display")).toBeEnabled();
    await press(page, "Send to Hallway display");
    await expect
      .poll(async () => {
        await finishCommands(page);
        return heading(page).textContent();
      })
      .toContain("Your dashboard is saved");
    await press(page, "Done");

    await expect(guide(page)).toHaveCount(0);
    await expect(news(page)).toHaveCount(0);
    expect(await stored(page)).toHaveLength(1);
  });

  test("a word about it in the editor of another dashboard moves nothing", async ({
    page,
  }) => {
    await start(page, { dashboards: "demo" });
    await openGuideFromNew(page);
    await showSending(page);
    await onCommand(page, CREATE, "refuse");
    await onCommand(page, CREATE, "wait");
    await press(page, "Send to Hallway display");
    await expect(status(page)).toHaveText("Saving…");
    await page.keyboard.press("Escape");
    await openDashboard(page, "Kitchen display");
    const canvas = page.locator("ods-canvas img").first();
    await expect(canvas).toBeVisible();
    await expect(page.locator("ods-app .shell")).toBeVisible();
    const before = await canvas.boundingBox();
    await finishCommands(page, CREATE);

    await expect(news(page)).toContainText("“My day” was not saved.");
    expect(await canvas.boundingBox()).toEqual(before);
    await news(page).getByRole("button", { name: "Dismiss alert" }).click();
    await expect(news(page)).toHaveCount(0);
  });

  test("at the last step draws it anew when it is opened again", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await page.keyboard.press("Escape");
    await expect(guide(page)).toHaveCount(0);
    expect(await callCount(page, DRAW)).toBe(1);
    await emptyList(page).click();

    await expectStep(page, 3, "Send it");
    await expect.poll(() => callCount(page, DRAW)).toBe(2);
    await expect(button(page, "Send to Hallway display")).toBeEnabled();
  });

  test("keeps the choices until it is opened again", async ({ page }) => {
    await start(page);
    await showSources(page);
    await choose(page, "Weather", "weather.home");
    await guide(page).getByRole("button", { name: "Close" }).click();
    await expect(guide(page)).toHaveCount(0);
    await emptyList(page).click();

    await expectStep(page, 2, "Choose your sources");
    await expect(guide(page)).toContainText("weather.home");
    expect(await stored(page)).toEqual([]);
  });

  test("stores nothing, and after a reload it begins again when asked", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await page.keyboard.press("Escape");
    await expect(guide(page)).toHaveCount(0);
    expect(await stored(page)).toEqual([]);
    await page.reload();

    await expect(emptyList(page)).toBeVisible();
    await expect(guide(page)).toHaveCount(0);
    await emptyList(page).click();
    await expectStep(page, 1, "Pick your display");
  });

  test("is not done by a reload, so it begins again by itself", async ({
    page,
  }) => {
    await start(page);
    await showStarters(page);
    await page.reload();

    await expectStep(page, 1, "Pick your display");
  });

  test("is not done by a click beside it", async ({ page }) => {
    await start(page);
    await expectStep(page, 1, "Pick your display");
    await page.mouse.click(4, 4);
    await press(page, "Next");

    await expectStep(page, 2, "Pick what it shows");
  });

  test("takes an answer about sources that comes later as void", async ({
    page,
  }) => {
    await start(page);
    await showStarters(page);
    await expect(starter(page, "My day")).toBeChecked();
    await onCommand(page, READ, "wait");
    await press(page, "Next");
    await page.keyboard.press("Escape");
    await finishCommands(page);
    await emptyList(page).click();

    await expectStep(page, 2, "Pick what it shows");
    await expect(button(page, "Next")).toBeEnabled();
  });
});

test.describe("it does not open by itself", () => {
  test("with a dashboard, or after the last one was deleted", async ({
    page,
  }) => {
    await start(page);
    await showSending(page);
    await press(page, "Keep as draft");
    await page.evaluate(() => window.localStorage.clear());
    await page.getByRole("button", { name: "Dashboards", exact: true }).click();
    const menu = await openDashboardMenu(page, "My day");
    await menu.getByRole("menuitem", { name: /Delete/ }).click();
    await page
      .getByRole("dialog", { name: "Delete dashboard?", exact: true })
      .getByRole("button", { name: "Delete dashboard", exact: true })
      .click();

    await expect(emptyList(page)).toBeVisible();
    await expect(guide(page)).toHaveCount(0);
  });

  test("when stored dashboards exist, even if the only one is broken", async ({
    page,
  }) => {
    await start(page, { dashboards: "demo" });

    await test.step("with the dashboards of the user", async () => {
      await expect(
        page.getByText("3 dashboards", { exact: true })
      ).toBeVisible();
      await expect(guide(page)).toHaveCount(0);
      expect(await callCount(page, DEVICES)).toBe(0);
    });

    await test.step("with only a broken dashboard, which can be kept", async () => {
      await page.evaluate(() => {
        const [first, ...others] = window.__ODS_E2E__.dashboards();
        for (const { id } of others) window.__ODS_E2E__.deleteElsewhere(id);
        window.__ODS_E2E__.breakDashboard(first.id, "This is broken");
        // The panel is opened again, with what is stored now.
        const panel = document.querySelector("ods-app") as HTMLElement & {
          hass?: unknown;
        };
        const next = document.createElement("ods-app") as typeof panel;
        const { hass } = panel;
        panel.replaceWith(next);
        next.hass = hass;
      });

      await expect(page.getByText("This is broken")).toBeVisible();
      await expect(guide(page)).toHaveCount(0);
      await expect(emptyList(page)).toHaveCount(0);
    });
  });
});

test.describe("from the list with dashboards", () => {
  test("New dashboard hands over its display, and offers it again later", async ({
    page,
  }) => {
    await start(page, {
      dashboards: "demo",
      devices: ["hallway", "kitchen"],
    });
    const dialog = await openNew(page);
    await dialog
      .getByRole("combobox", { name: "Device" })
      .selectOption("kitchen");
    await dialog.getByRole("button", { name: "Guide me" }).click();

    await expect(dialog).toHaveCount(0);
    await expectStep(page, 1, "Pick your display");
    await expect(
      guide(page).getByRole("combobox", { name: "Device" })
    ).toHaveValue("kitchen");
    await page.keyboard.press("Escape");
    await expect(guide(page)).toHaveCount(0);
    await openNew(page);
    await dialog.getByRole("button", { name: "Guide me" }).click();
    await expectStep(page, 1, "Pick your display");
  });

  test("unsaved changes in another dashboard survive", async ({ page }) => {
    const name = page.getByRole("textbox", { name: "Dashboard name" });
    await start(page, { dashboards: "demo" });
    await openDashboard(page, "Kitchen display");
    await name.fill("Kitchen draft");
    await page.getByRole("button", { name: "Dashboards", exact: true }).click();
    const dialog = await openNew(page);
    await dialog.getByRole("button", { name: "Guide me" }).click();
    await showSending(page);
    await press(page, "Send to Hallway display");
    await expectStep(page, 3, "Your dashboard is saved");

    page.once("dialog", (question) => void question.dismiss());
    await press(page, "Open in the editor");
    await press(page, "Done");
    await openDashboard(page, "Kitchen display");
    await expect(name).toHaveValue("Kitchen draft");
  });
});

test.describe("going back", () => {
  test("another starter asks for its own sources, the same one keeps them", async ({
    page,
  }) => {
    await start(page);
    await showSources(page);
    await choose(page, "Weather", "weather.home");
    await press(page, "Back");
    await expectStep(page, 2, "Pick what it shows");
    await expect(starter(page, "My day")).toBeChecked();
    await press(page, "Next");
    await expect(guide(page)).toContainText("weather.home");

    await press(page, "Back");
    await starter(page, "Weather").click();
    await press(page, "Next");
    await expectStep(page, 2, "Choose your sources");
    await expect(guide(page)).not.toContainText("weather.home");
  });

  test("turning the display changes the offer, and says what is gone", async ({
    page,
  }) => {
    await start(page);
    await showStarters(page);
    await starter(page, "Home overview").click();
    await press(page, "Back");
    await expectStep(page, 1, "Pick your display");
    await guide(page)
      .getByRole("button", { name: "Turn 90° to the right" })
      .click();
    await press(page, "Next");

    await expect(guide(page)).toContainText(
      "“Home overview” does not fit this display."
    );
    await expect(starter(page, "My day")).toBeChecked();
    expect(await lastCall(page, STARTERS)).toMatchObject({
      width: 480,
      height: 800,
    });
    await press(page, "Next");
    await press(page, "Skip");
    await press(page, "Send to Hallway display");
    await expectStep(page, 3, "Your dashboard is saved");
    expect((await stored(page))[0].display).toMatchObject({
      width: 480,
      height: 800,
      rotation: 270,
      deviceId: "hallway",
    });
  });

  test("waits for the starters of the display before it goes on", async ({
    page,
  }) => {
    await start(page);
    await expectStep(page, 1, "Pick your display");
    await onCommand(page, STARTERS, "wait");
    await press(page, "Next");
    await expect(button(page, "Next")).toBeDisabled();
    await expect(guide(page)).toContainText("Looking for dashboards that fit");
    await expect
      .poll(async () => {
        await finishCommands(page);
        return button(page, "Next").isEnabled();
      })
      .toBe(true);
  });

  test("a press on Next counts, also when the starters come after it", async ({
    page,
  }) => {
    await start(page);
    await showSources(page);
    await onCommand(page, STARTERS, "wait");
    await onCommand(page, READ, "wait");
    await press(page, "Back");
    await press(page, "Next");
    await expect
      .poll(async () => {
        await finishCommands(page, STARTERS);
        return starter(page, "My day").count();
      })
      .toBe(1);

    await expect
      .poll(async () => {
        await finishCommands(page, READ);
        return heading(page).textContent();
      })
      .toContain("Choose your sources");
    expect(await callCount(page, READ)).toBe(2);
  });

  test("a display that no starter fits leaves an empty dashboard", async ({
    page,
  }) => {
    await start(page);
    await guide(page)
      .getByRole("radio", { name: /Custom size/ })
      .click();
    await guide(page).getByRole("spinbutton", { name: "Width" }).fill("128");
    await guide(page).getByRole("spinbutton", { name: "Height" }).fill("296");
    await press(page, "Continue without a display");

    await expect(guide(page)).toContainText(
      "No starter dashboard fits this display."
    );
    await expect(button(page, "Next")).toBeDisabled();
    await expect(button(page, "Start with an empty dashboard")).toBeEnabled();
  });
});

test.describe("reaching everything", () => {
  test("with the keyboard alone", async ({ page }) => {
    await start(page);
    await expectStep(page, 1, "Pick your display");
    const pressKey = async (name: string) => {
      await expect(button(page, name)).toBeEnabled();
      await button(page, name).focus();
      await page.keyboard.press("Enter");
    };
    await expectFocusStaysIn(page, "ods-guide-dialog");
    await pressKey("Next");
    await expectStep(page, 2, "Pick what it shows");
    await expect(starter(page, "My day")).toBeChecked();
    await starter(page, "My day").focus();
    await page.keyboard.press("ArrowRight");
    await expect(starter(page, "Weather")).toBeChecked();
    await pressKey("Next");
    await expectStep(page, 2, "Choose your sources");
    const field = guide(page).getByRole("button", { name: "Your entity" });
    await field.last().focus();
    await page.keyboard.press("Enter");
    await expect(guide(page).getByRole("option").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(entityList(page)).toHaveCount(0);
    await expect(heading(page)).toContainText("Choose your sources");
    await pressKey("Next");
    await expectStep(page, 3, "Send it");
    await pressKey("Send to Hallway display");
    await expectStep(page, 3, "Your dashboard is saved");
    await pressKey("Done");

    await expect(guide(page)).toHaveCount(0);
    expect(await stored(page)).toMatchObject([{ name: "Weather" }]);
  });

  test("Escape brings the focus back to the button that opened it", async ({
    page,
  }) => {
    await start(page);
    await expectStep(page, 1, "Pick your display");
    await page.keyboard.press("Escape");
    await expect(guide(page)).toHaveCount(0);
    await emptyList(page).focus();
    await page.keyboard.press("Enter");
    await expectStep(page, 1, "Pick your display");
    await page.keyboard.press("Escape");

    await expect(emptyList(page)).toBeFocused();
  });

  test("the list has the focus after a guide that opened by itself", async ({
    page,
  }) => {
    await start(page);
    await expectStep(page, 1, "Pick your display");
    await page.keyboard.press("Escape");

    await expect(guide(page)).toHaveCount(0);
    await expect.poll(() => focusedElement(page)).toBe("ods-gallery");
  });

  test("the page behind stays out of reach after the panel was put back", async ({
    page,
  }) => {
    await start(page);
    await expectStep(page, 1, "Pick your display");
    await page.evaluate(() => {
      const panel = document.querySelector("ods-app");
      const place = panel?.parentElement;
      panel?.remove();
      if (panel) place?.append(panel);
    });

    await expect
      .poll(() =>
        guide(page)
          .locator("dialog")
          .evaluate((dialog) => dialog.matches(":modal"))
      )
      .toBe(true);
    await expectFocusStaysIn(page, "ods-guide-dialog");
  });

  test("on a narrow screen the buttons stay in view on every step", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await start(page, { unavailable: ["Garage"] });
    const expectInView = async (names: string[]) => {
      for (const name of names) {
        await expect(button(page, name)).toBeInViewport({ ratio: 1 });
      }
      const widths = await guide(page).evaluate((element) => {
        const parts = element.shadowRoot?.querySelectorAll(".body, .dialog");
        return [...(parts ?? [])].map(
          ({ scrollWidth, clientWidth }) => scrollWidth - clientWidth
        );
      });
      expect(widths).toEqual([0, 0]);
    };
    await expectStep(page, 1, "Pick your display");
    await expectInView(["Continue without a display", "Next"]);
    const drawing = guide(page).locator("ods-display-picker section.preview");
    expect(
      await drawing.evaluate(
        ({ scrollHeight, clientHeight }) => scrollHeight - clientHeight
      )
    ).toBe(0);
    await press(page, "Next");
    await expect(starter(page, "My day")).toBeChecked();
    await expectInView(["Back", "Start with an empty dashboard", "Next"]);
    await press(page, "Next");
    await expectStep(page, 2, "Choose your sources");
    await expectInView(["Back", "Skip", "Next"]);
    await press(page, "Skip");
    await expect(button(page, "Send to Hallway display")).toBeEnabled();
    await expectInView(["Back", "Keep as draft", "Send to Hallway display"]);
  });

  test("in German", async ({ page }) => {
    await start(page, { address: "/?lang=de" });
    await expect(heading(page)).toContainText("Schritt 1 von 3");
    await press(page, "Weiter");
    await expect(heading(page)).toContainText("Schritt 2 von 3");
    await expect(button(page, "Weiter")).toBeEnabled();
    await press(page, "Weiter");
    await press(page, "Überspringen");
    await expect(heading(page)).toContainText("Schritt 3 von 3");
    await press(page, "An Hallway display senden");

    await expect(guide(page).getByRole("alert")).toContainText(
      "Das Bild ist auf dem Display"
    );
    expect((await stored(page))[0]).toMatchObject({ language: "de" });
  });

  test("what it does and how it ended is announced", async ({ page }) => {
    await start(page);
    await showSources(page);
    await onCommand(page, DRAW, "wait");
    await press(page, "Skip");
    await expect(status(page)).toHaveText(
      "Drawing your dashboard with your data…"
    );
    await expect(button(page, "Send to Hallway display")).toBeDisabled();
    await finishCommands(page);
    await expect(status(page)).toBeEmpty();
    await press(page, "Send to Hallway display");

    await expect(guide(page).getByRole("alert")).toContainText(
      "The picture is on the display"
    );
  });
});
